import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";
import type { Idl } from "@coral-xyz/anchor";
import { Connection, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import type { WalletContextState } from "@solana/wallet-adapter-react";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import idl from "../idl.json";
import { Buffer } from "buffer";

export type Cfg = {
  cluster: string;
  rpc: string;
  programId: string;
  admin: string;
  treasury: string;
  authority: string;
  mints: { USDC: string; LHX: string };
  feeBps: number;
  minMarginBps: number;
  maxRoyaltyBps: number;
};

export const DECIMALS = 6;
export const TIERS = [
  { key: "research", label: "Research", desc: "Internal evaluation and non-commercial research. No redistribution." },
  { key: "commercial", label: "Commercial training", desc: "Train and evaluate commercial models within one organization. No raw-data resale." },
  { key: "eval", label: "Evaluation", desc: "Benchmark and test models. No training or redistribution." },
] as const;

export const USE = { RESEARCH: 1, COMMERCIAL: 2, EVAL: 4, RESALE: 8 } as const;
export const TIER_USE = [USE.RESEARCH, USE.COMMERCIAL, USE.EVAL];
export const SUB_STATUS = ["Pending", "Approved", "Rejected", "Withdrawn"] as const;

export const toUnits = (n: number) => new BN(Math.round(n * 10 ** DECIMALS));
export const fromUnits = (v: BN | number | bigint) => Number(v.toString()) / 10 ** DECIMALS;
export const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: 2 }));
export const short = (k: PublicKey | string) => {
  const s = typeof k === "string" ? k : k.toBase58();
  return `${s.slice(0, 4)}…${s.slice(-4)}`;
};

export function symbolOf(cfg: Cfg, mint: PublicKey | string) {
  const m = typeof mint === "string" ? mint : mint.toBase58();
  if (m === cfg.mints.USDC) return "USDC";
  if (m === cfg.mints.LHX) return "LHX";
  return "SPL";
}

export function getProgram(connection: Connection, wallet?: WalletContextState): any {
  const w =
    wallet && wallet.publicKey && wallet.signTransaction
      ? (wallet as any)
      : {
          publicKey: PublicKey.default,
          signTransaction: async (t: any) => t,
          signAllTransactions: async (t: any) => t,
        };
  const provider = new AnchorProvider(connection, w, { commitment: "confirmed" });
  return new Program(idl as Idl, provider);
}

const PID = new PublicKey((idl as any).address);
export const pda = {
  config: () => PublicKey.findProgramAddressSync([Buffer.from("config")], PID)[0],
  request: (buyer: PublicKey, id: BN) =>
    PublicKey.findProgramAddressSync([Buffer.from("request"), buyer.toBuffer(), id.toArrayLike(Buffer, "le", 8)], PID)[0],
  submission: (request: PublicKey, hash: Uint8Array) =>
    PublicKey.findProgramAddressSync([Buffer.from("sub"), request.toBuffer(), Buffer.from(hash)], PID)[0],
  experience: (creator: PublicKey, id: BN) =>
    PublicKey.findProgramAddressSync([Buffer.from("experience"), creator.toBuffer(), id.toArrayLike(Buffer, "le", 8)], PID)[0],
  license: (exp: PublicKey, buyer: PublicKey, tier: number) =>
    PublicKey.findProgramAddressSync([Buffer.from("license"), exp.toBuffer(), buyer.toBuffer(), Buffer.from([tier])], PID)[0],
};

export const ata = (mint: PublicKey, owner: PublicKey) => getAssociatedTokenAddressSync(mint, owner, true);

/** Idempotent "create ATA if missing" for each owner, paid by `payer`. */
export function ensureAtas(payer: PublicKey, mint: PublicKey, owners: PublicKey[]) {
  const seen = new Set<string>();
  return owners
    .filter((o) => (seen.has(o.toBase58()) ? false : (seen.add(o.toBase58()), true)))
    .map((o) => createAssociatedTokenAccountIdempotentInstruction(payer, ata(mint, o), o, mint, TOKEN_PROGRAM_ID));
}

/** Sign with the connected wallet, send through our own RPC, wait for confirmation. */
export async function send(connection: Connection, wallet: WalletContextState, ixs: TransactionInstruction[]) {
  if (!wallet.publicKey || !wallet.signTransaction) throw new Error("Connect a wallet first");
  const tx = new Transaction().add(...ixs);
  tx.feePayer = wallet.publicKey;
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  const signed = await wallet.signTransaction(tx);
  const sig = await connection.sendRawTransaction(signed.serialize(), { skipPreflight: false });
  const res = await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
  if (res.value.err) throw new Error("Transaction failed: " + JSON.stringify(res.value.err));
  return sig;
}

export function explorerTx(cfg: Cfg, sig: string) {
  const c = cfg.cluster === "local" ? `custom&customUrl=${encodeURIComponent(cfg.rpc)}` : cfg.cluster;
  return `https://explorer.solana.com/tx/${sig}?cluster=${c}`;
}
export function explorerAddr(cfg: Cfg, a: string) {
  const c = cfg.cluster === "local" ? `custom&customUrl=${encodeURIComponent(cfg.rpc)}` : cfg.cluster;
  return `https://explorer.solana.com/address/${a}?cluster=${c}`;
}

export async function sha256(buf: ArrayBuffer) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
}
export const toHex = (b: Uint8Array | number[]) => Array.from(b).map((x) => x.toString(16).padStart(2, "0")).join("");

export function errText(e: any): string {
  const code = e?.error?.errorMessage || e?.error?.errorCode?.code;
  if (code) return code;
  const logs: string[] | undefined = e?.logs || e?.transactionLogs;
  const m = logs?.map((l) => /Error Message: (.*)/.exec(l)?.[1]).find(Boolean);
  if (m) return m;
  const msg = String(e?.message || e);
  const mm = /Error Message: ([^.]*)/.exec(msg);
  return mm ? mm[1] : msg.slice(0, 220);
}
