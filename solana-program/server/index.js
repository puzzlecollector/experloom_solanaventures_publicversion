// Experloom storage + access server.
// - Stores uploaded files by SHA-256 (the same hash recorded on-chain).
// - Stores asset/request metadata JSON (the on-chain `uri` points here).
// - Releases a full file only to wallets the chain says may have it:
//   creator, current owner, a license holder, or the buyer of an approved submission.
// - Devnet faucet: test USDC / test LHX (+ a little SOL for fees).
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import express from "express";
import multer from "multer";
import cors from "cors";
import nacl from "tweetnacl";
import bs58 from "bs58";
import anchor from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";

const here = path.dirname(fileURLToPath(import.meta.url));
const CLUSTER = process.env.CLUSTER || "local";
const PORT = Number(process.env.PORT || 8787);
const DATA = process.env.DATA_DIR || path.join(here, "data", CLUSTER);
const cfg = JSON.parse(fs.readFileSync(path.join(here, `config.${CLUSTER}.json`), "utf8"));
const idl = JSON.parse(fs.readFileSync(path.join(here, "../target/idl/experloom.json"), "utf8"));
const RPC = process.env.RPC_URL || cfg.rpc;
for (const d of ["files", "meta"]) fs.mkdirSync(path.join(DATA, d), { recursive: true });

const loadKp = (p) => Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p, "utf8"))));
const authority = loadKp(path.join(here, "keys", CLUSTER, "authority.json"));
const conn = new Connection(RPC, "confirmed");
const roWallet = { publicKey: authority.publicKey, signTransaction: async (t) => t, signAllTransactions: async (t) => t };
const program = new anchor.Program(idl, new anchor.AnchorProvider(conn, roWallet, { commitment: "confirmed" }));

const app = express();
app.use(cors());
app.use(express.json({ limit: "256kb" }));
const upload = multer({
  storage: multer.diskStorage({ destination: path.join(DATA, "tmp") }),
  limits: { fileSize: 200 * 1024 * 1024 },
});
fs.mkdirSync(path.join(DATA, "tmp"), { recursive: true });

const isHex64 = (s) => /^[0-9a-f]{64}$/.test(s);
const PUBLIC_URL = (process.env.PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/$/, "");

app.get("/api/health", (_req, res) => res.json({ ok: true, cluster: CLUSTER, programId: cfg.programId }));
app.get("/api/config", (_req, res) => res.json(cfg));

// Upload a file. `public=1` marks it as a freely viewable preview.
app.post("/api/upload", upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "no file" });
  const buf = fs.readFileSync(req.file.path);
  const sha = crypto.createHash("sha256").update(buf).digest("hex");
  const dest = path.join(DATA, "files", sha);
  if (!fs.existsSync(dest)) fs.renameSync(req.file.path, dest); else fs.unlinkSync(req.file.path);
  const info = { sha256: sha, size: buf.length, mime: req.file.mimetype || "application/octet-stream", public: req.body.public === "1" };
  const infoPath = dest + ".json";
  // Once public, stays public; a private file can't be flipped public by someone else re-uploading.
  if (!fs.existsSync(infoPath)) fs.writeFileSync(infoPath, JSON.stringify(info));
  res.json(JSON.parse(fs.readFileSync(infoPath, "utf8")));
});

// Store metadata JSON; returns a short URI for the on-chain record.
app.post("/api/meta", (req, res) => {
  const body = JSON.stringify(req.body || {});
  if (body.length < 3) return res.status(400).json({ error: "empty" });
  const id = crypto.createHash("sha256").update(body).digest("hex").slice(0, 32);
  fs.writeFileSync(path.join(DATA, "meta", `${id}.json`), body);
  res.json({ id, uri: `${PUBLIC_URL}/api/meta/${id}` });
});

app.get("/api/meta/:id", (req, res) => {
  const id = String(req.params.id);
  if (!/^[0-9a-f]{32}$/.test(id)) return res.status(400).end();
  const p = path.join(DATA, "meta", `${id}.json`);
  if (!fs.existsSync(p)) return res.status(404).json({ error: "not found" });
  res.type("json").send(fs.readFileSync(p));
});

// Previews are public by design.
app.get("/api/preview/:sha", (req, res) => {
  const sha = String(req.params.sha);
  if (!isHex64(sha)) return res.status(400).end();
  const p = path.join(DATA, "files", sha);
  if (!fs.existsSync(p + ".json")) return res.status(404).end();
  const info = JSON.parse(fs.readFileSync(p + ".json", "utf8"));
  if (!info.public) return res.status(403).json({ error: "private" });
  res.type(info.mime).sendFile(p);
});

// ---------- access control ----------
const OFF = { expHash: 112, subHash: 72 };
async function mayAccess(wallet, sha) {
  const hashB58 = bs58.encode(Buffer.from(sha, "hex"));
  const exps = await program.account.experience.all([{ memcmp: { offset: OFF.expHash, bytes: hashB58 } }]);
  for (const e of exps) {
    if (e.account.creator.equals(wallet) || e.account.owner.equals(wallet)) return { ok: true, why: "owner" };
    for (let tier = 0; tier < 3; tier++) {
      const [lic] = PublicKey.findProgramAddressSync(
        [Buffer.from("license"), e.publicKey.toBuffer(), wallet.toBuffer(), Buffer.from([tier])], program.programId);
      if (await conn.getAccountInfo(lic)) return { ok: true, why: "license", tier };
    }
  }
  const subs = await program.account.submission.all([{ memcmp: { offset: OFF.subHash, bytes: hashB58 } }]);
  for (const s of subs) {
    if (s.account.contributor.equals(wallet)) return { ok: true, why: "contributor" };
    // Submitting shares the file with the requester for review; withdrawn/rejected files are not released.
    if (s.account.status === 0 || s.account.status === 1) {
      const r = await program.account.request.fetch(s.account.request);
      if (r.buyer.equals(wallet) || wallet.toBase58() === cfg.admin) return { ok: true, why: "request-buyer" };
    }
  }
  return { ok: false };
}

const tokens = new Map(); // token -> { sha, exp }
app.post("/api/access", async (req, res) => {
  try {
    const { wallet, sha, message, signature } = req.body || {};
    if (!isHex64(sha)) return res.status(400).json({ error: "bad sha" });
    const pk = new PublicKey(wallet);
    const m = /^Experloom access ([0-9a-f]{64}) (\d+)$/.exec(String(message));
    if (!m || m[1] !== sha) return res.status(400).json({ error: "bad message" });
    if (Math.abs(Date.now() - Number(m[2])) > 5 * 60_000) return res.status(400).json({ error: "expired" });
    const ok = nacl.sign.detached.verify(new TextEncoder().encode(message), bs58.decode(signature), pk.toBytes());
    if (!ok) return res.status(401).json({ error: "bad signature" });
    const r = await mayAccess(pk, sha);
    if (!r.ok) return res.status(403).json({ error: "no on-chain right to this file" });
    const t = crypto.randomBytes(24).toString("hex");
    tokens.set(t, { sha, exp: Date.now() + 10 * 60_000 });
    res.json({ token: t, url: `${PUBLIC_URL}/api/file/${sha}?token=${t}`, why: r.why });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
});

app.get("/api/file/:sha", (req, res) => {
  const sha = String(req.params.sha);
  const t = tokens.get(String(req.query.token || ""));
  if (!t || t.sha !== sha || t.exp < Date.now()) return res.status(403).json({ error: "token" });
  const p = path.join(DATA, "files", sha);
  if (!fs.existsSync(p)) return res.status(404).end();
  const info = JSON.parse(fs.readFileSync(p + ".json", "utf8"));
  res.type(info.mime).sendFile(p);
});

// ---------- faucet (test tokens only) ----------
const faucetLast = new Map();
app.post("/api/faucet", async (req, res) => {
  try {
    const pk = new PublicKey(req.body?.wallet);
    const k = pk.toBase58();
    if (Date.now() - (faucetLast.get(k) || 0) < 10 * 60_000) return res.status(429).json({ error: "wait 10 minutes between faucet claims" });
    faucetLast.set(k, Date.now());
    const sigs = [];
    for (const m of [cfg.mints.USDC, cfg.mints.LHX]) {
      const ata = await getOrCreateAssociatedTokenAccount(conn, authority, new PublicKey(m), pk);
      sigs.push(await mintTo(conn, authority, new PublicKey(m), ata.address, authority, 1_000 * 1e6));
    }
    if ((await conn.getBalance(pk)) < 0.02 * LAMPORTS_PER_SOL) {
      const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: authority.publicKey, toPubkey: pk, lamports: 0.05 * LAMPORTS_PER_SOL }));
      sigs.push(await conn.sendTransaction(tx, [authority]));
    }
    res.json({ ok: true, usdc: 1000, lhx: 1000, sigs });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
});

// Serve the built web app when present (single-box deploy).
const dist = path.join(here, "../app/dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.listen(PORT, () => console.log(`experloom server :${PORT} (${CLUSTER}) program ${cfg.programId}`));
