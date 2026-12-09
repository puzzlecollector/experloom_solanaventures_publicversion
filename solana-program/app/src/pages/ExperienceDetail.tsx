import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { PublicKey } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { useBump, useCfg, useLicenses, useOne, useProgram } from "../lib/data";
import type { ExperienceMeta } from "../lib/api";
import { requestAccess } from "../lib/api";
import {
  ata, ensureAtas, errText, explorerAddr, explorerTx, fmt, fromUnits, pda, send, short, symbolOf, toHex, toUnits,
  TIERS, TIER_USE, USE,
} from "../lib/chain";
import { Art } from "../components/Art";
import { useToast } from "../components/Toast";

export default function ExperienceDetail() {
  const { id } = useParams();
  const row = useOne<ExperienceMeta>("experience", id);
  const { rows: allLic } = useLicenses();
  const cfg = useCfg();
  const program = useProgram();
  const { connection } = useConnection();
  const wallet = useWallet();
  const { setVisible } = useWalletModal();
  const toast = useToast();
  const { bump } = useBump();
  const [busy, setBusy] = useState<string | null>(null);
  const [terms, setTerms] = useState<{ sale: string; l: string[] } | null>(null);

  if (row === undefined) return <div className="wrap pad"><div className="skeleton tall" /></div>;
  if (row === null) return <div className="wrap pad"><h2>Experience not found</h2></div>;

  const { a, meta: m, pk } = row;
  const sym = symbolOf(cfg, a.mint);
  const me = wallet.publicKey;
  const isOwner = !!me && a.owner.equals(me);
  const isCreator = !!me && a.creator.equals(me);
  const lic = (allLic || []).filter((l) => l.a.experience.equals(pk));
  const myLic = me ? lic.filter((l) => l.a.buyer.equals(me)) : [];
  const fee = cfg.feeBps / 10000;
  const resale = !a.owner.equals(a.creator);
  const roy = resale ? a.royaltyBps / 10000 : 0;
  const mint = new PublicKey(a.mint);
  const treasury = new PublicKey(cfg.treasury);

  async function run(label: string, fn: () => Promise<string>, ok: string) {
    if (!me) return setVisible(true);
    setBusy(label);
    try {
      const sig = await fn();
      toast("ok", ok, explorerTx(cfg, sig));
      setTimeout(bump, 800);
    } catch (e: any) {
      toast("err", errText(e));
    } finally {
      setBusy(null);
    }
  }

  const buyLicense = (tier: number) =>
    run(`lic${tier}`, async () => {
      const price = a.licensePrices[tier];
      const ix = await program.methods
        .buyLicense(tier, price)
        .accounts({
          buyer: me!, config: pda.config(), experience: pk, license: pda.license(pk, me!, tier),
          buyerAta: ata(mint, me!), ownerAta: ata(mint, a.owner), creatorAta: ata(mint, a.creator), treasuryAta: ata(mint, treasury),
        })
        .instruction();
      return send(connection, wallet, [...ensureAtas(me!, mint, [a.owner, a.creator, treasury]), ix]);
    }, `${TIERS[tier].label} license acquired — recorded on-chain`);

  const buyOwnership = () =>
    run("own", async () => {
      const ix = await program.methods
        .buyExperience(a.salePrice)
        .accounts({
          buyer: me!, config: pda.config(), experience: pk,
          buyerAta: ata(mint, me!), sellerAta: ata(mint, a.owner), creatorAta: ata(mint, a.creator), treasuryAta: ata(mint, treasury),
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .instruction();
      return send(connection, wallet, [...ensureAtas(me!, mint, [a.owner, a.creator, treasury]), ix]);
    }, "Ownership transferred to your wallet. Human source stays attached.");

  const saveTerms = () =>
    run("terms", async () => {
      const ix = await program.methods
        .setTerms(toUnits(Number(terms!.sale) || 0), terms!.l.map((x) => toUnits(Number(x) || 0)))
        .accounts({ owner: me!, experience: pk })
        .instruction();
      return send(connection, wallet, [ix]);
    }, "Terms updated");

  const setConsent = (uses: number, revoked: boolean) =>
    run("consent", async () => {
      const ix = await program.methods.setConsent(uses, revoked).accounts({ creator: me!, experience: pk }).instruction();
      return send(connection, wallet, [ix]);
    }, revoked ? "Consent revoked — no new sales or licenses" : "Consent updated");

  const openFile = async () => {
    if (!me || !wallet.signMessage) return setVisible(true);
    try {
      const r = await requestAccess(me.toBase58(), toHex(a.contentHash), wallet.signMessage);
      window.open(r.url, "_blank");
    } catch (e: any) {
      toast("err", e.message);
    }
  };

  const salePrice = fromUnits(a.salePrice);
  const canAccess = isOwner || isCreator || myLic.length > 0;

  return (
    <div className="wrap pad">
      <Link to="/explore" className="link-arrow back">← Buy experiences</Link>
      <div className="detail">
        <div>
          <div className="detail-art">
            <Art id={pk.toBase58()} preview={m?.preview} label={m?.title} />
          </div>
          <div className="eyebrow mono mt">{(m?.category || "EXPERIENCE").toUpperCase()} / HUMAN KNOWLEDGE ASSET</div>
          <h1 className="h1">{m?.title || "Untitled"}</h1>
          {m?.subtitle && <p className="lede acid-soft">{m.subtitle}</p>}
          <p className="body">{m?.description}</p>

          {m?.story && (
            <div className="story">
              {(
                [
                  ["SITUATION", m.story.situation],
                  ["WHAT I DID", m.story.action],
                  ["OUTCOME", m.story.outcome],
                  ["WHAT I LEARNED", m.story.reflection],
                ] as const
              ).filter(([, v]) => v).map(([k, v], i) => (
                <div key={k} className="story-step">
                  <span className="mono acid">0{i + 1} · {k}</span>
                  <p>{k === "WHAT I LEARNED" ? <em>“{v}”</em> : v}</p>
                </div>
              ))}
            </div>
          )}

          {m?.includes?.length ? (
            <>
              <h3 className="h3">What's included</h3>
              <ul className="ticks">{m.includes.map((x) => <li key={x}>{x}</li>)}</ul>
            </>
          ) : null}

          <h3 className="h3">On-chain record</h3>
          <dl className="facts mono small">
            <dt>Human source</dt><dd><a href={explorerAddr(cfg, a.creator.toBase58())} target="_blank" rel="noreferrer">{m?.creatorName ? `${m.creatorName} · ` : ""}{short(a.creator)}</a></dd>
            <dt>Current owner</dt><dd>{short(a.owner)}{isOwner ? " (you)" : ""}</dd>
            <dt>Content hash</dt><dd className="break">{toHex(a.contentHash)}</dd>
            <dt>Allowed uses</dt><dd>{["Research", "Commercial", "Evaluation", "Resale"].filter((_, i) => a.allowedUses & (1 << i)).join(" · ") || "None"}</dd>
            <dt>Consent</dt><dd className={a.consentRevoked ? "err" : "acid"}>{a.consentRevoked ? "Revoked by creator" : "Active"}</dd>
            <dt>Creator royalty</dt><dd>{a.royaltyBps / 100}% on every resale and owner-earned license</dd>
            <dt>Volume</dt><dd>{fmt(fromUnits(a.volume))} {sym} · {a.sales} sales · {a.licenses} licenses</dd>
            <dt>Account</dt><dd><a href={explorerAddr(cfg, pk.toBase58())} target="_blank" rel="noreferrer">{short(pk)} ↗</a></dd>
          </dl>

          <h3 className="h3">License holders <span className="muted small">— who is using this data</span></h3>
          {lic.length === 0 ? <p className="muted">No licenses yet.</p> : (
            <table className="tbl mono small">
              <thead><tr><th>Licensee</th><th>Tier</th><th>Paid</th><th>When</th></tr></thead>
              <tbody>
                {lic.map((l) => (
                  <tr key={l.pk.toBase58()}>
                    <td>{short(l.a.buyer)}</td>
                    <td>{TIERS[l.a.tier]?.label}</td>
                    <td>{fmt(fromUnits(l.a.price))} {sym}</td>
                    <td>{new Date(Number(l.a.paidAt) * 1000).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <aside className="panel">
          <div className="eyebrow mono">CHOOSE THE RIGHTS</div>
          {a.consentRevoked && <div className="notice err">The creator revoked consent. No new licenses or sales.</div>}
          {TIERS.map((t, i) => {
            const p = fromUnits(a.licensePrices[i]);
            const allowed = (a.allowedUses & TIER_USE[i]) !== 0;
            const have = myLic.some((l) => l.a.tier === i);
            return (
              <div key={t.key} className={`tier ${!allowed || p === 0 ? "off" : ""}`}>
                <div className="row between">
                  <strong>{t.label}</strong>
                  <span className="mono">{p > 0 ? `${fmt(p)} ${sym}` : "—"}</span>
                </div>
                <p className="muted small">{t.desc}</p>
                {have ? (
                  <span className="mono acid small">✓ You hold this license</span>
                ) : (
                  <button
                    className="btn btn-line sm"
                    disabled={!!busy || !allowed || p === 0 || a.consentRevoked}
                    onClick={() => buyLicense(i)}
                  >
                    {!allowed ? "Not permitted by creator" : busy === `lic${i}` ? "Confirm in wallet…" : "License"}
                  </button>
                )}
              </div>
            );
          })}

          <div className="tier own">
            <div className="row between">
              <strong>Ownership transfer</strong>
              <span className="mono">{salePrice > 0 ? `${fmt(salePrice)} ${sym}` : "Not listed"}</span>
            </div>
            <p className="muted small">The ownership record moves to your wallet. The human source stays attached forever and keeps consent.</p>
            {salePrice > 0 && (
              <div className="split-table mono small">
                <span>Seller</span><span>{fmt(salePrice * (1 - fee - roy))}</span>
                {resale && (<><span>Creator royalty</span><span>{fmt(salePrice * roy)}</span></>)}
                <span>Platform</span><span>{fmt(salePrice * fee)}</span>
              </div>
            )}
            {!isOwner && (
              <button
                className="btn btn-acid sm"
                disabled={!!busy || salePrice === 0 || a.consentRevoked || (resale && !(a.allowedUses & USE.RESALE))}
                onClick={buyOwnership}
              >
                {busy === "own" ? "Confirm in wallet…" : "Acquire ownership"}
              </button>
            )}
          </div>

          <div className="fine mono small muted">
            Payment splits are executed atomically by the Experloom program: {cfg.feeBps / 100}% platform
            {a.royaltyBps ? `, ${a.royaltyBps / 100}% creator royalty on resale` : ""}, remainder to the owner.
          </div>

          {canAccess && (
            <button className="btn btn-ghost sm full" onClick={openFile}>
              Open full data (sign to verify rights)
            </button>
          )}

          {isOwner && (
            <div className="owner-box">
              <div className="eyebrow mono">YOU OWN THIS · SET TERMS</div>
              {terms ? (
                <>
                  <label className="lbl">Ownership price ({sym}, 0 = not for sale)</label>
                  <input className="input" value={terms.sale} onChange={(e) => setTerms({ ...terms, sale: e.target.value })} />
                  {TIERS.map((t, i) => (
                    <div key={t.key}>
                      <label className="lbl">{t.label} license ({sym}, 0 = off)</label>
                      <input className="input" value={terms.l[i]} onChange={(e) => { const l = [...terms.l]; l[i] = e.target.value; setTerms({ ...terms, l }); }} />
                    </div>
                  ))}
                  <button className="btn btn-acid sm" disabled={!!busy} onClick={saveTerms}>{busy === "terms" ? "Confirm…" : "Save terms"}</button>
                </>
              ) : (
                <button className="btn btn-line sm" onClick={() => setTerms({ sale: String(salePrice), l: a.licensePrices.map((x: any) => String(fromUnits(x))) })}>
                  Edit price & licenses
                </button>
              )}
            </div>
          )}

          {isCreator && (
            <div className="owner-box">
              <div className="eyebrow mono">YOUR CONSENT · ONLY YOU CONTROL THIS</div>
              {[["Research", USE.RESEARCH], ["Commercial training", USE.COMMERCIAL], ["Evaluation", USE.EVAL], ["Resale by owners", USE.RESALE]].map(([label, bit]) => (
                <label key={label as string} className="check">
                  <input
                    type="checkbox"
                    checked={(a.allowedUses & (bit as number)) !== 0}
                    disabled={!!busy}
                    onChange={(e) => setConsent(e.target.checked ? a.allowedUses | (bit as number) : a.allowedUses & ~(bit as number), a.consentRevoked)}
                  />
                  {label as string}
                </label>
              ))}
              <button className={`btn sm ${a.consentRevoked ? "btn-acid" : "btn-danger"}`} disabled={!!busy} onClick={() => setConsent(a.allowedUses, !a.consentRevoked)}>
                {a.consentRevoked ? "Restore consent" : "Revoke consent"}
              </button>
              <p className="muted small">Revoking blocks all new sales and licenses. Existing licenses remain on the public record.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
