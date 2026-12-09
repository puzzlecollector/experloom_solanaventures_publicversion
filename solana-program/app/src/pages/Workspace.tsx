import { Link } from "react-router-dom";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useBalances, useCfg, useExperiences, useLicenses, useRequests, useSubmissions } from "../lib/data";
import { fmt, fromUnits, short, SUB_STATUS, symbolOf, TIERS } from "../lib/chain";
import { ExperienceCard, RequestCard } from "../components/Cards";

export default function Workspace() {
  const { publicKey: me } = useWallet();
  const cfg = useCfg();
  const bal = useBalances();
  const { rows: exps } = useExperiences();
  const { rows: lics } = useLicenses();
  const { rows: subs } = useSubmissions();
  const { rows: reqs } = useRequests();

  if (!me)
    return (
      <div className="wrap pad narrow center">
        <div className="eyebrow mono">WORKSPACE</div>
        <h1 className="h1">A workspace,<br /><span className="acid">ready for you.</span></h1>
        <p className="lede">Connect Phantom, Solflare, Backpack or any Solana wallet to see your assets, licenses and earnings.</p>
        <WalletMultiButton />
      </div>
    );

  const created = (exps || []).filter((e) => e.a.creator.equals(me));
  const owned = (exps || []).filter((e) => e.a.owner.equals(me) && !e.a.creator.equals(me));
  const myLics = (lics || []).filter((l) => l.a.buyer.equals(me));
  const mySubs = (subs || []).filter((s) => s.a.contributor.equals(me));
  const myReqs = (reqs || []).filter((r) => r.a.buyer.equals(me));
  const reqMap = new Map((reqs || []).map((r) => [r.pk.toBase58(), r]));
  const expMap = new Map((exps || []).map((e) => [e.pk.toBase58(), e]));
  const taskEarned = mySubs.filter((s) => s.a.status === 1).reduce((t, s) => t + fromUnits(reqMap.get(s.a.request.toBase58())?.a.reward || 0), 0);
  const licensesOnMine = (lics || []).filter((l) => created.some((e) => e.pk.equals(l.a.experience)));
  const createdVolume = created.reduce((t, e) => t + fromUnits(e.a.volume), 0);

  return (
    <div className="wrap pad">
      <div className="eyebrow mono">WORKSPACE · {short(me)}</div>
      <h1 className="h1">Your knowledge,<br /><span className="acid">your asset.</span></h1>
      <div className="stats">
        <div className="stat"><span className="mono muted small">WALLET</span><b>{bal ? `${fmt(bal.USDC)} USDC` : "…"}</b><span className="muted small">{bal ? `${fmt(bal.LHX)} LHX · ${bal.SOL.toFixed(3)} SOL` : ""}</span></div>
        <div className="stat"><span className="mono muted small">EARNED FROM TASKS</span><b>{fmt(taskEarned)}</b><span className="muted small">{mySubs.filter((s) => s.a.status === 1).length} approved contributions</span></div>
        <div className="stat"><span className="mono muted small">YOUR ASSETS' VOLUME</span><b>{fmt(createdVolume)}</b><span className="muted small">{licensesOnMine.length} licenses sold on your data</span></div>
        <div className="stat"><span className="mono muted small">LIBRARY</span><b>{myLics.length + owned.length}</b><span className="muted small">{myLics.length} licenses · {owned.length} owned</span></div>
      </div>

      <section className="mt">
        <div className="sec-head"><h2 className="h2 sm">Created by you</h2><Link to="/contribute" className="link-arrow">Sell another →</Link></div>
        {created.length === 0 ? <p className="muted">Nothing yet.</p> : <div className="grid">{created.map((r) => <ExperienceCard key={r.pk.toBase58()} r={r} />)}</div>}
      </section>

      {licensesOnMine.length > 0 && (
        <section className="mt">
          <h2 className="h2 sm">Who licensed your data</h2>
          <table className="tbl mono small">
            <thead><tr><th>Asset</th><th>Licensee</th><th>Tier</th><th>Paid</th><th>When</th></tr></thead>
            <tbody>
              {licensesOnMine.map((l) => {
                const e = expMap.get(l.a.experience.toBase58());
                return (
                  <tr key={l.pk.toBase58()}>
                    <td><Link to={`/experience/${l.a.experience.toBase58()}`}>{e?.meta?.title || short(l.a.experience)}</Link></td>
                    <td>{short(l.a.buyer)}</td><td>{TIERS[l.a.tier]?.label}</td>
                    <td>{fmt(fromUnits(l.a.price))} {e ? symbolOf(cfg, e.a.mint) : ""}</td>
                    <td>{new Date(Number(l.a.paidAt) * 1000).toLocaleDateString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      <section className="mt">
        <h2 className="h2 sm">Library — licenses & ownership</h2>
        {myLics.length + owned.length === 0 ? <p className="muted">You haven't acquired anything yet. <Link to="/explore">Explore →</Link></p> : (
          <>
            {owned.length > 0 && <div className="grid">{owned.map((r) => <ExperienceCard key={r.pk.toBase58()} r={r} />)}</div>}
            {myLics.length > 0 && (
              <table className="tbl mono small mt">
                <thead><tr><th>Asset</th><th>Tier</th><th>Paid</th><th>When</th></tr></thead>
                <tbody>
                  {myLics.map((l) => {
                    const e = expMap.get(l.a.experience.toBase58());
                    return (
                      <tr key={l.pk.toBase58()}>
                        <td><Link to={`/experience/${l.a.experience.toBase58()}`}>{e?.meta?.title || short(l.a.experience)}</Link></td>
                        <td>{TIERS[l.a.tier]?.label}</td><td>{fmt(fromUnits(l.a.price))}</td>
                        <td>{new Date(Number(l.a.paidAt) * 1000).toLocaleDateString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </>
        )}
      </section>

      <section className="mt">
        <h2 className="h2 sm">Your task submissions</h2>
        {mySubs.length === 0 ? <p className="muted">None yet. <Link to="/requests">Find paid tasks →</Link></p> : (
          <table className="tbl mono small">
            <thead><tr><th>Request</th><th>File hash</th><th>Status</th><th>Reward</th></tr></thead>
            <tbody>
              {mySubs.map((s) => {
                const r = reqMap.get(s.a.request.toBase58());
                return (
                  <tr key={s.pk.toBase58()}>
                    <td><Link to={`/requests/${s.a.request.toBase58()}`}>{r?.meta?.title || short(s.a.request)}</Link></td>
                    <td>{Array.from(s.a.contentHash as number[]).slice(0, 5).map((x) => x.toString(16).padStart(2, "0")).join("")}…</td>
                    <td className={s.a.status === 1 ? "acid" : ""}>{SUB_STATUS[s.a.status]}</td>
                    <td>{r ? `${fmt(fromUnits(r.a.reward))} ${symbolOf(cfg, r.a.mint)}` : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {myReqs.length > 0 && (
        <section className="mt">
          <h2 className="h2 sm">Requests you posted</h2>
          <div className="grid">{myReqs.map((r) => <RequestCard key={r.pk.toBase58()} r={r} />)}</div>
        </section>
      )}
    </div>
  );
}
