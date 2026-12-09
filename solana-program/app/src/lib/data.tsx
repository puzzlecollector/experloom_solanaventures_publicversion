import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { getAccount } from "@solana/spl-token";
import type { Cfg } from "./chain";
import { ata, getProgram } from "./chain";
import { getMeta } from "./api";
import type { ExperienceMeta, RequestMeta, SubmissionMeta } from "./api";

export const CfgContext = createContext<Cfg | null>(null);
export const useCfg = () => useContext(CfgContext)!;

export function useProgram() {
  const { connection } = useConnection();
  const wallet = useWallet();
  return useMemo(() => getProgram(connection, wallet), [connection, wallet]);
}

// A tiny global "something changed on-chain, refetch" signal.
const BumpCtx = createContext<{ n: number; bump: () => void }>({ n: 0, bump: () => {} });
export function BumpProvider({ children }: { children: ReactNode }) {
  const [n, setN] = useState(0);
  const bump = useCallback(() => setN((x) => x + 1), []);
  return <BumpCtx.Provider value={{ n, bump }}>{children}</BumpCtx.Provider>;
}
export const useBump = () => useContext(BumpCtx);

export type Row<A, M> = { pk: PublicKey; a: A; meta: M | null };

function useAll<A, M>(name: string, filter?: (r: Row<A, M>) => boolean) {
  const program = useProgram();
  const { n } = useBump();
  const [rows, setRows] = useState<Row<A, M>[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const list = await (program.account as any)[name].all();
        const out: Row<A, M>[] = await Promise.all(
          list.map(async (x: any) => ({ pk: x.publicKey, a: x.account, meta: x.account.uri ? await getMeta<M>(x.account.uri) : null })),
        );
        out.sort((p: any, q: any) => Number(q.a.createdAt ?? q.a.paidAt ?? 0) - Number(p.a.createdAt ?? p.a.paidAt ?? 0));
        if (!dead) setRows(filter ? out.filter(filter) : out);
      } catch (e: any) {
        if (!dead) setErr(String(e?.message || e));
      }
    })();
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [program, n, name]);
  return { rows, err };
}

export const useExperiences = () => useAll<any, ExperienceMeta>("experience");
export const useRequests = () => useAll<any, RequestMeta>("request");
export const useSubmissions = () => useAll<any, SubmissionMeta>("submission");
export const useLicenses = () => useAll<any, null>("license");

export function useOne<M>(name: string, key?: string) {
  const program = useProgram();
  const { n } = useBump();
  const [row, setRow] = useState<Row<any, M> | null | undefined>(undefined);
  useEffect(() => {
    if (!key) return;
    let dead = false;
    (async () => {
      try {
        const pk = new PublicKey(key);
        const a = await (program.account as any)[name].fetch(pk);
        const meta = a.uri ? await getMeta<M>(a.uri) : null;
        if (!dead) setRow({ pk, a, meta });
      } catch {
        if (!dead) setRow(null);
      }
    })();
    return () => {
      dead = true;
    };
  }, [program, name, key, n]);
  return row;
}

export function useBalances() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const cfg = useCfg();
  const { n } = useBump();
  const [b, setB] = useState<{ SOL: number; USDC: number; LHX: number } | null>(null);
  useEffect(() => {
    if (!publicKey) return setB(null);
    let dead = false;
    (async () => {
      const tok = async (m: string) => {
        try {
          return Number((await getAccount(connection, ata(new PublicKey(m), publicKey))).amount) / 1e6;
        } catch {
          return 0;
        }
      };
      const [sol, usdc, lhx] = await Promise.all([connection.getBalance(publicKey), tok(cfg.mints.USDC), tok(cfg.mints.LHX)]);
      if (!dead) setB({ SOL: sol / 1e9, USDC: usdc, LHX: lhx });
    })();
    return () => {
      dead = true;
    };
  }, [connection, publicKey, cfg, n]);
  return b;
}
