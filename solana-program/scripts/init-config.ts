// Initialise the global Config once, signed by the program's upgrade authority.
//   AUTHORITY_KEY=path/to/deployer.json ADMIN=<hot registrar pubkey> TREASURY=<fee wallet> RPC_URL=<rpc> npx ts-node scripts/init-config.ts
import * as anchor from "@coral-xyz/anchor";
import { readFileSync } from "fs";
const idl = JSON.parse(readFileSync(process.cwd() + "/target/idl/experloom.json", "utf8"));
const kp = anchor.web3.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.env.AUTHORITY_KEY!, "utf8"))));
const conn = new anchor.web3.Connection(process.env.RPC_URL || "https://api.devnet.solana.com", "confirmed");
const program = new anchor.Program(idl, new anchor.AnchorProvider(conn, new anchor.Wallet(kp), {}));
const LOADER = new anchor.web3.PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
const [config] = anchor.web3.PublicKey.findProgramAddressSync([Buffer.from("config")], program.programId);
const [programData] = anchor.web3.PublicKey.findProgramAddressSync([program.programId.toBuffer()], LOADER);
(async () => {
  if (await conn.getAccountInfo(config)) { console.log("config already exists:", config.toBase58()); return; }
  const admin = new anchor.web3.PublicKey(process.env.ADMIN!), treasury = new anchor.web3.PublicKey(process.env.TREASURY!);
  const sig = await program.methods.initConfig(1000, 2000, 1000)
    .accounts({ authority: kp.publicKey, admin, treasury, config, program: program.programId, programData } as any).rpc();
  const c: any = await (program.account as any).config.fetch(config);
  console.log("config", config.toBase58(), "admin", c.admin.toBase58(), "treasury", c.treasury.toBase58(), "fee", c.feeBps, "sig", sig);
})().catch((e) => { console.error(String(e?.message || e).replace(/api-key=[^&\s]+/g, "api-key=***")); process.exit(1); });
