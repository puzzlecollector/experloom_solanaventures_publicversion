// Seed demo content through the real stack (server upload → on-chain tx) and verify access gating.
// Usage: node scripts/seed.mjs --cluster local|devnet [--server http://localhost:8787]
import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import { fileURLToPath } from "url";
import anchor from "@coral-xyz/anchor";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, LAMPORTS_PER_SOL, sendAndConfirmTransaction } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo, getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from "@solana/spl-token";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const cluster = arg("--cluster", "local");
const SERVER = arg("--server", "http://localhost:8787");
const cfg = JSON.parse(fs.readFileSync(path.join(root, `server/config.${cluster}.json`), "utf8"));
const idl = JSON.parse(fs.readFileSync(path.join(root, "target/idl/experloom.json"), "utf8"));
const loadKp = (p) => Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p, "utf8"))));
const conn = new Connection(cfg.rpc, "confirmed");
const admin = loadKp(path.join(os.homedir(), ".config/solana/id.json"));
const authority = loadKp(path.join(root, "server/keys", cluster, "authority.json"));
const BN = anchor.BN;
const U = (n) => new BN(Math.round(n * 1e6));

function persona(name) {
  const dir = path.join(root, "server/keys", cluster, "demo");
  fs.mkdirSync(dir, { recursive: true });
  const p = path.join(dir, `${name}.json`);
  if (!fs.existsSync(p)) fs.writeFileSync(p, JSON.stringify(Array.from(Keypair.generate().secretKey)), { mode: 0o600 });
  return loadKp(p);
}
const prog = (kp) => new anchor.Program(idl, new anchor.AnchorProvider(conn, new anchor.Wallet(kp), { commitment: "confirmed" }));
const USDC = new PublicKey(cfg.mints.USDC);
const LHX = new PublicKey(cfg.mints.LHX);
const treasury = new PublicKey(cfg.treasury);
const [configPda] = PublicKey.findProgramAddressSync([Buffer.from("config")], new PublicKey(cfg.programId));
const ata = (m, o) => getAssociatedTokenAddressSync(m, o, true);

async function fund(kp) {
  if ((await conn.getBalance(kp.publicKey)) > 0.05 * LAMPORTS_PER_SOL) return;
  const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: kp.publicKey, lamports: (cluster === "local" ? 2 : 0.08) * LAMPORTS_PER_SOL }));
  await sendAndConfirmTransaction(conn, tx, [admin]);
}
async function give(kp, amount) {
  for (const m of [USDC, LHX]) {
    const a = await getOrCreateAssociatedTokenAccount(conn, admin, m, kp.publicKey);
    await mintTo(conn, admin, m, a.address, authority, amount * 1e6);
  }
}
async function upload(buf, name, mime, isPublic) {
  const fd = new FormData();
  fd.append("public", isPublic ? "1" : "0");
  fd.append("file", new Blob([buf], { type: mime }), name);
  const r = await fetch(`${SERVER}/api/upload`, { method: "POST", body: fd });
  return r.json();
}
async function meta(m) {
  const r = await fetch(`${SERVER}/api/meta`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(m) });
  return (await r.json()).uri;
}
async function access(kp, sha) {
  const message = `Experloom access ${sha} ${Date.now()}`;
  const sig = nacl.sign.detached(new TextEncoder().encode(message), kp.secretKey);
  const r = await fetch(`${SERVER}/api/access`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ wallet: kp.publicKey.toBase58(), sha, message, signature: bs58.encode(sig) }),
  });
  return { status: r.status, body: await r.json() };
}

// ───────── personas ─────────
const lab = persona("humanoid-lab");
const voiceLab = persona("speech-lab");
const potter = persona("potter");
const fishmonger = persona("fishmonger");
const halmeoni = persona("halmeoni");
const walker = persona("walker");
const dev = persona("dev");
const collector = persona("collector");
const all = [lab, voiceLab, potter, fishmonger, halmeoni, walker, dev, collector];
for (const kp of all) await fund(kp);
await give(lab, 20000);
await give(voiceLab, 5000);
await give(collector, 2000);
for (const kp of [potter, fishmonger, halmeoni, walker, dev]) await give(kp, 50);
// The authority (faucet) must not need admin for mintTo; mint authority is `authority`.

// ───────── requests ─────────
const REQS = [
  {
    kp: lab, mint: USDC, price: 40, reward: 24, items: 50, meta: {
      kind: "request", title: "Korean kitchen: cut, fold, plate", company: "Humanoid manipulation lab", category: "Egocentric video",
      description: "First-person video of everyday Korean kitchen tasks — trimming vegetables, folding a towel, plating banchan with chopsticks. Natural hand-object interaction in small, real home kitchens, including mistakes and corrections.",
      requirements: ["Chest- or head-mounted phone, hands visible the whole time", "3–8 minute continuous clip, one task per clip", "Note one correction you made", "No non-consenting faces, no addresses"],
      format: "MP4 · 1080p · 30fps+ · egocentric", rights: "Commercial training license to the requester. Contributor keeps attribution.",
    },
  },
  {
    kp: lab, mint: USDC, price: 60, reward: 38, items: 20, meta: {
      kind: "request", title: "Busan market: handling a slippery catch", company: "Humanoid manipulation lab", category: "Human demonstration",
      description: "Experienced fishmongers demonstrating how to grip, gut and portion slippery fish. Regrips and slip recoveries are the most valuable moments for dexterous manipulation research.",
      requirements: ["Hands and object clearly in frame", "At least one regrip or slip recovery", "A short note on grip choice"],
      format: "MP4 · egocentric or fixed overhead", rights: "Commercial training license to the requester.",
    },
  },
  {
    kp: voiceLab, mint: LHX, price: 30, reward: 20, items: 100, meta: {
      kind: "request", title: "Gyeongsang dialect: everyday requests", company: "Voice agent startup", category: "Speech & language",
      description: "Natural Busan / Gyeongsang-dialect speech asking for everyday things — ordering, giving directions, correcting yourself mid-sentence. Pauses and self-corrections are wanted, not edited out.",
      requirements: ["Your own voice only", "Quiet room, phone mic is fine", "20 short requests per recording, with a transcript"],
      format: "WAV/M4A + transcript", rights: "Speech recognition training only. No voice cloning or speaker identification.",
    },
  },
];
const reqPks = [];
for (const [i, r] of REQS.entries()) {
  const p = prog(r.kp);
  const id = new BN(1000 + i);
  const [pk] = PublicKey.findProgramAddressSync([Buffer.from("request"), r.kp.publicKey.toBuffer(), id.toArrayLike(Buffer, "le", 8)], p.programId);
  reqPks.push(pk);
  if (await conn.getAccountInfo(pk)) continue;
  await p.methods.createRequest(id, U(r.price), U(r.reward), r.items, await meta(r.meta))
    .accounts({ buyer: r.kp.publicKey, mint: r.mint, buyerAta: ata(r.mint, r.kp.publicKey) }).rpc();
  console.log("request", r.meta.title);
}

// A contributor submits to request 0 and gets approved → real payout.
const clip = Buffer.from(`demo egocentric clip · folding a towel · ${cluster}`);
const clipSha = crypto.createHash("sha256").update(clip).digest();
await upload(clip, "towel.mp4", "video/mp4", false);
{
  const p = prog(walker);
  const [sub] = PublicKey.findProgramAddressSync([Buffer.from("sub"), reqPks[0].toBuffer(), clipSha], p.programId);
  if (!(await conn.getAccountInfo(sub))) {
    await p.methods.submit(Array.from(clipSha), await meta({ kind: "submission", note: "Folded a towel; sleeve caught once, released and refolded.", media: null, preview: null }))
      .accounts({ contributor: walker.publicKey, request: reqPks[0] }).rpc();
    for (const o of [walker.publicKey, treasury]) await getOrCreateAssociatedTokenAccount(conn, admin, USDC, o);
    await prog(lab).methods.approveSubmission()
      .accounts({ reviewer: lab.publicKey, config: configPda, request: reqPks[0], submission: sub, vault: ata(USDC, reqPks[0]), contributorAta: ata(USDC, walker.publicKey), treasuryAta: ata(USDC, treasury), tokenProgram: TOKEN_PROGRAM_ID })
      .rpc();
    console.log("submission approved → walker paid 24 USDC");
  }
}

// ───────── experiences ─────────
const ALL = 0b1111;
const EXPS = [
  {
    kp: potter, mint: USDC, sale: 120, lic: [15, 45, 10], roy: 500, meta: {
      title: "The feel of the clay", subtitle: "Small corrections. Years of instinct.", category: "Human demonstration", creatorName: "Experienced ceramic artist",
      description: "What changes when the clay is too wet? A ceramic artist describes the small decisions that turn a collapsing form into a finished vessel, with synchronized hand movements and reflections.",
      story: { situation: "A bowl begins to wobble on the wheel. The clay is wetter than usual.", action: "Reduce the wheel speed. Support the outside wall and lift with lighter pressure.", outcome: "The wall stabilizes. The artist switches from force to timing.", reflection: "I felt the clay pull against my fingers. Pushing harder would have made it collapse." },
      includes: ["24 narrated demonstration episodes", "Action, outcome, and correction annotations", "Hand-coordinate schema and confidence notes", "Context and contributor consent record"],
    },
  },
  {
    kp: fishmonger, mint: USDC, sale: 200, lic: [20, 80, 15], roy: 800, meta: {
      title: "Jagalchi: a mackerel in forty seconds", subtitle: "Grip, slip, regrip. Thirty years at the market.", category: "Egocentric video", creatorName: "Fishmonger, Jagalchi Market, Busan",
      description: "Head-mounted footage of gutting and portioning slippery fish at speed, with narrated grip decisions. Rich in slip-and-recovery moments that robot hands struggle with.",
      story: { situation: "The fish is cold and slick; it slides as the knife goes in.", action: "Pin the head with the thumb, rotate the wrist instead of pressing harder.", outcome: "The cut runs clean without crushing the flesh.", reflection: "Strength is useless on a wet fish. Angle is everything." },
      includes: ["40 egocentric clips, 1080p", "Grip-change timestamps", "Narration transcript (KR/EN)", "Bystander faces redacted"],
    },
  },
  {
    kp: halmeoni, mint: LHX, sale: 0, lic: [10, 40, 8], roy: 0, meta: {
      title: "Kimchi timing you can't put in a recipe", subtitle: "Taste, wait, salt again.", category: "Professional judgment", creatorName: "Home cook, 50 years",
      description: "A Busan grandmother explains, in Gyeongsang dialect, how she judges salting, rinsing and fermentation by touch and taste — paired with video of each decision.",
      story: { situation: "The cabbage is thicker than usual this season.", action: "Leave it in salt two hours longer and test by bending the thickest leaf.", outcome: "The leaf folds without snapping — ready to rinse.", reflection: "The recipe says six hours. The cabbage tells you when." },
      includes: ["12 narrated sessions", "Dialect transcript + standard Korean + English", "Decision-point annotations"],
    },
  },
  {
    kp: walker, mint: USDC, sale: 60, lic: [6, 25, 5], roy: 500, meta: {
      title: "Seomyeon at rush hour, on foot", subtitle: "The map said five minutes. I needed a calmer five.", category: "First-person perspective", creatorName: "Noise-sensitive commuter",
      description: "First-person routes through Seomyeon underground and streets, with the reasons behind each choice — crowd density, noise, accessibility — that maps miss.",
      story: { situation: "The shortest route goes through a crowded, noisy underground mall.", action: "Take a slightly longer side street with wider sidewalks.", outcome: "The walk takes longer but feels less overwhelming.", reflection: "Shortest isn't best for everyone." },
      includes: ["18 first-person route narratives", "Decision points and environmental context", "Redacted location and bystander fields"],
    },
  },
  {
    kp: dev, mint: USDC, sale: 90, lic: [8, 30, 12], roy: 300, meta: {
      title: "Beyond the API docs", subtitle: "The fix that never made the manual.", category: "Professional judgment", creatorName: "Backend engineer",
      description: "Real integration walkthroughs: failed calls, useful error messages, working fixes, and the reasoning that connects them.",
      story: { situation: "An otherwise valid request gets a 409 after the API changes.", action: "Read the new error payload, add an idempotency key, retry once.", outcome: "The request succeeds without creating a duplicate record.", reflection: "The response body explained the new requirement before the docs did." },
      includes: ["36 versioned integration episodes", "Sanitized request/response traces", "Failure-to-fix comparisons"],
    },
  },
];
const expPks = [];
for (const [i, e] of EXPS.entries()) {
  const p = prog(e.kp);
  const id = new BN(2000 + i);
  const [pk] = PublicKey.findProgramAddressSync([Buffer.from("experience"), e.kp.publicKey.toBuffer(), id.toArrayLike(Buffer, "le", 8)], p.programId);
  expPks.push(pk);
  if (await conn.getAccountInfo(pk)) continue;
  const data = Buffer.from(`${e.meta.title} · full dataset · ${cluster}`);
  const media = await upload(data, "data.bin", "application/octet-stream", false);
  const uri = await meta({ kind: "experience", ...e.meta, media, preview: null });
  await p.methods.createExperience(id, Array.from(Buffer.from(media.sha256, "hex")), uri, U(e.sale), e.lic.map(U), e.roy, ALL)
    .accounts({ creator: e.kp.publicKey, mint: e.mint }).rpc();
  console.log("experience", e.meta.title);
}

// Activity: collector licenses the clay (commercial) and buys the mackerel outright.
const cp = prog(collector);
for (const o of [potter, fishmonger].map((k) => k.publicKey).concat([treasury])) await getOrCreateAssociatedTokenAccount(conn, admin, USDC, o);
const [lic] = PublicKey.findProgramAddressSync([Buffer.from("license"), expPks[0].toBuffer(), collector.publicKey.toBuffer(), Buffer.from([1])], cp.programId);
if (!(await conn.getAccountInfo(lic))) {
  await cp.methods.buyLicense(1, U(45)).accounts({ buyer: collector.publicKey, config: configPda, experience: expPks[0], license: lic, buyerAta: ata(USDC, collector.publicKey), ownerAta: ata(USDC, potter.publicKey), creatorAta: ata(USDC, potter.publicKey), treasuryAta: ata(USDC, treasury) }).rpc();
  console.log("collector licensed 'The feel of the clay'");
}
const mk = await cp.account.experience.fetch(expPks[1]);
if (mk.owner.equals(fishmonger.publicKey)) {
  await cp.methods.buyExperience(U(200)).accounts({ buyer: collector.publicKey, config: configPda, experience: expPks[1], buyerAta: ata(USDC, collector.publicKey), sellerAta: ata(USDC, fishmonger.publicKey), creatorAta: ata(USDC, fishmonger.publicKey), treasuryAta: ata(USDC, treasury), tokenProgram: TOKEN_PROGRAM_ID }).rpc();
  await cp.methods.setTerms(U(260), [U(20), U(80), U(15)]).accounts({ owner: collector.publicKey, experience: expPks[1] }).rpc();
  console.log("collector bought the mackerel and relisted at 260");
}

// ───────── access-gating checks ─────────
const clayMeta = await (await fetch(`${SERVER}/api/meta/${(await cp.account.experience.fetch(expPks[0])).uri.split("/").pop()}`)).json();
const claySha = clayMeta.media.sha256;
const checks = [
  ["licensee (collector) → clay", collector, claySha, 200],
  ["creator (potter) → clay", potter, claySha, 200],
  ["stranger (dev) → clay", dev, claySha, 403],
  ["requester (lab) → approved clip", lab, clipSha.toString("hex"), 200],
  ["contributor (walker) → own clip", walker, clipSha.toString("hex"), 200],
  ["other requester (voiceLab) → clip", voiceLab, clipSha.toString("hex"), 403],
];
let pass = 0;
for (const [label, kp, sha, want] of checks) {
  const r = await access(kp, sha);
  const ok = r.status === want;
  if (ok) pass++;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}: ${r.status} ${r.body.why || r.body.error || ""}`);
  if (ok && r.status === 200) {
    const f = await fetch(r.body.url);
    console.log(`     file download ${f.status} (${(await f.arrayBuffer()).byteLength} bytes)`);
  }
}
console.log(`access checks ${pass}/${checks.length}`);
