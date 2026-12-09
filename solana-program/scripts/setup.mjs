// One-time cluster setup: test mints (tUSDC, tLHX), program config, treasury ATAs.
// Usage: node scripts/setup.mjs --cluster local|devnet
import fs from "fs";
import path from "path";
import os from "os";
import { fileURLToPath } from "url";
import anchor from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, LAMPORTS_PER_SOL, sendAndConfirmTransaction } from "@solana/web3.js";
import { createMint, getOrCreateAssociatedTokenAccount } from "@solana/spl-token";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const cluster = process.argv.includes("--cluster") ? process.argv[process.argv.indexOf("--cluster") + 1] : "local";
const RPC = { local: "http://127.0.0.1:8899", devnet: "https://api.devnet.solana.com" }[cluster];
if (!RPC) throw new Error("cluster must be local or devnet");

const idl = JSON.parse(fs.readFileSync(path.join(root, "target/idl/experloom.json"), "utf8"));
const loadKp = (p) => Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p, "utf8"))));
function keyFile(name) {
  const dir = path.join(root, "server/keys", cluster);
  fs.mkdirSync(dir, { recursive: true });
  const p = path.join(dir, `${name}.json`);
  if (!fs.existsSync(p)) fs.writeFileSync(p, JSON.stringify(Array.from(Keypair.generate().secretKey)), { mode: 0o600 });
  return loadKp(p);
}

const conn = new Connection(RPC, "confirmed");
const admin = loadKp(path.join(os.homedir(), ".config/solana/id.json"));
const authority = keyFile("authority"); // mint authority + faucet fee payer (server-held)
const treasury = keyFile("treasury");
const provider = new anchor.AnchorProvider(conn, new anchor.Wallet(admin), { commitment: "confirmed" });
const program = new anchor.Program(idl, provider);

const outPath = path.join(root, `server/config.${cluster}.json`);
const prev = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, "utf8")) : {};

async function fund(pk, sol) {
  const bal = await conn.getBalance(pk);
  if (bal >= sol * LAMPORTS_PER_SOL * 0.5) return;
  if (cluster === "local") {
    await conn.confirmTransaction(await conn.requestAirdrop(pk, sol * LAMPORTS_PER_SOL), "confirmed");
  } else {
    const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: pk, lamports: sol * LAMPORTS_PER_SOL }));
    await sendAndConfirmTransaction(conn, tx, [admin]);
  }
}

console.log("cluster", cluster, "admin", admin.publicKey.toBase58());
await fund(authority.publicKey, cluster === "local" ? 50 : 0.3);
await fund(treasury.publicKey, cluster === "local" ? 1 : 0.02);

const usdc = prev.mints?.USDC ? new PublicKey(prev.mints.USDC) : await createMint(conn, admin, authority.publicKey, null, 6);
const lhx = prev.mints?.LHX ? new PublicKey(prev.mints.LHX) : await createMint(conn, admin, authority.publicKey, null, 6);
console.log("tUSDC", usdc.toBase58(), "tLHX", lhx.toBase58());

const [configPda] = PublicKey.findProgramAddressSync([Buffer.from("config")], program.programId);
if (!(await conn.getAccountInfo(configPda))) {
  await program.methods.initConfig(1000, 2000, 1000)
    .accounts({ admin: admin.publicKey, treasury: treasury.publicKey, config: configPda })
    .rpc();
  console.log("config initialised");
}
const cfg = await program.account.config.fetch(configPda);
for (const m of [usdc, lhx]) await getOrCreateAssociatedTokenAccount(conn, admin, m, cfg.treasury);

const out = {
  cluster, rpc: RPC, programId: program.programId.toBase58(),
  admin: cfg.admin.toBase58(), treasury: cfg.treasury.toBase58(),
  authority: authority.publicKey.toBase58(),
  mints: { USDC: usdc.toBase58(), LHX: lhx.toBase58() },
  feeBps: cfg.feeBps, minMarginBps: cfg.minMarginBps, maxRoyaltyBps: cfg.maxRoyaltyBps,
};
fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
fs.writeFileSync(path.join(root, `app/src/config.${cluster}.json`), JSON.stringify(out, null, 2));
fs.copyFileSync(path.join(root, "target/idl/experloom.json"), path.join(root, "app/src/idl.json"));
console.log("wrote", outPath);
