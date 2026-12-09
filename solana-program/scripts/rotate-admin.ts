import * as anchor from "@coral-xyz/anchor";
import { readFileSync } from "fs";
const idl = JSON.parse(readFileSync(process.cwd() + "/target/idl/experloom.json", "utf8"));
const kp = anchor.web3.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.env.ADMIN_KEY!, "utf8"))));
const conn = new anchor.web3.Connection("https://api.devnet.solana.com", "confirmed");
const provider = new anchor.AnchorProvider(conn, new anchor.Wallet(kp), {});
const program = new anchor.Program(idl, provider);
const [config] = anchor.web3.PublicKey.findProgramAddressSync([Buffer.from("config")], program.programId);
const [programData] = anchor.web3.PublicKey.findProgramAddressSync([program.programId.toBuffer()], new anchor.web3.PublicKey("BPFLoaderUpgradeab1e11111111111111111111111"));
(async () => {
  const before: any = await (program.account as any).config.fetch(config);
  console.log("before admin", before.admin.toBase58(), "treasury", before.treasury.toBase58());
  const to = new anchor.web3.PublicKey(process.env.NEW_ADMIN!);
  const sig = await program.methods.updateConfig(1000, 2000, 1000, to, to).accounts({ authority: kp.publicKey, config, program: program.programId, programData } as any).rpc();
  const after: any = await (program.account as any).config.fetch(config);
  console.log("after admin", after.admin.toBase58(), "treasury", after.treasury.toBase58(), sig);
})().catch((e) => { console.error(e); process.exit(1); });
