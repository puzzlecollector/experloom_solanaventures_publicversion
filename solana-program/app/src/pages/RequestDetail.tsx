import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { PublicKey } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { useBump, useCfg, useOne, useProgram, useSubmissions } from "../lib/data";
import type { RequestMeta, SubmissionMeta } from "../lib/api";
import { previewUrl, putMeta, requestAccess, uploadFile } from "../lib/api";
import { ata, ensureAtas, errText, explorerTx, fmt, fromUnits, pda, send, sha256, short, SUB_STATUS, symbolOf, toHex } from "../lib/chain";
import { useToast } from "../components/Toast";

export default function RequestDetail() {
  const { id } = useParams();
  const row = useOne<RequestMeta>("request", id);
  const { rows: subsAll } = useSubmissions();
  const cfg = useCfg();
  const program = useProgram();
  const { connection } = useConnection();
  const wallet = useWallet();
  const { setVisible } = useWalletModal();
  const toast = useToast();
  const { bump } = useBump();
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  if (row === undefined) return <div className="wrap pad"><div className="skeleton tall" /></div>;
  if (row === null) return <div className="wrap pad"><h2>Request not found</h2></div>;
  const { a, meta: m, pk } = row;
  const sym = symbolOf(cfg, a.mint);
  const me = wallet.publicKey;
  const isBuyer = !!me && (a.buyer.equals(me) || me.toBase58() === cfg.admin);
  const subs = (subsAll || []).filter((s) => s.a.request.equals(pk));
  const mine = me ? subs.filter((s) => s.a.contributor.equals(me)) : [];
  const mint = new PublicKey(a.mint);
  const treasury = new PublicKey(cfg.treasury);
  const reward = fromUnits(a.reward);
  const price = fromUnits(a.buyerPrice);

  async function run(label: string, fn: () => Promise<string>, ok: string) {
    if (!me) return setVisible(true);
    setBusy(label);
    try {
      const sig = await fn();
      toast("ok", ok, explorerTx(cfg, sig));
      setTimeout(bump, 800);
      return sig;
    } catch (e: any) {
      toast("err", errText(e));
    } finally {
      setBusy(null);
    }
  }

  const submit = () =>
    run("submit", async () => {
      if (!file) throw new Error("Choose a file to submit");
      const hash = await sha256(await file.arrayBuffer());
      const media = await uploadFile(file, false);
      if (media.sha256 !== toHex(hash)) throw new Error("Upload hash mismatch");
      // The file stays private; the requester reviews it through signed, on-chain-checked access.
      const meta: SubmissionMeta = { kind: "submission", note, media, preview: null };
      const { uri } = await putMeta(meta);
      const ix = await program.methods
        .submit(Array.from(hash), uri)
        .accounts({ contributor: me!, request: pk, submission: pda.submission(pk, hash) })
        .instruction();
      const sig = await send(connection, wallet, [ix]);
      setFile(null);
      setNote("");
      return sig;
    }, "Submitted on-chain. You'll be paid the moment it's approved.");

  const review = (s: any, approve: boolean) =>
    run(s.pk.toBase58(), async () => {
      const ix = approve
        ? await program.methods
            .approveSubmission()
            .accounts({
              reviewer: me!, config: pda.config(), request: pk, submission: s.pk,
              vault: ata(mint, pk), contributorAta: ata(mint, s.a.contributor), treasuryAta: ata(mint, treasury),
              tokenProgram: TOKEN_PROGRAM_ID,
            })
            .instruction()
        : await program.methods.rejectSubmission().accounts({ reviewer: me!, config: pda.config(), request: pk, submission: s.pk }).instruction();
      return send(connection, wallet, approve ? [...ensureAtas(me!, mint, [s.a.contributor, treasury]), ix] : [ix]);
    }, approve ? `Approved — ${fmt(reward)} ${sym} paid to the contributor` : "Rejected");

  const withdraw = (s: any) =>
    run(s.pk.toBase58(), async () => {
      const ix = await program.methods.withdrawSubmission().accounts({ contributor: me!, submission: s.pk }).instruction();
      return send(connection, wallet, [ix]);
    }, "Submission withdrawn");

  const close = () =>
    run("close", async () => {
      const ix = await program.methods
        .closeRequest()
        .accounts({ buyer: me!, request: pk, vault: ata(mint, pk), buyerAta: ata(mint, me!), tokenProgram: TOKEN_PROGRAM_ID })
        .instruction();
      return send(connection, wallet, [ix]);
    }, "Request closed — unspent escrow returned");

  const viewFile = async (s: any) => {
    if (!me || !wallet.signMessage) return setVisible(true);
    try {
      const r = await requestAccess(me.toBase58(), toHex(s.a.contentHash), wallet.signMessage);
      window.open(r.url, "_blank");
    } catch (e: any) {
      toast("err", e.message);
    }
  };

  return (
    <div className="wrap pad">
      <Link to="/requests" className="link-arrow back">← Find paid tasks</Link>
      <div className="detail">
        <div>
          <div className="eyebrow mono">{(m?.category || "REQUEST").toUpperCase()} · {m?.company || short(a.buyer)}</div>
          <h1 className="h1">{m?.title}</h1>
          <p className="body">{m?.description}</p>
          {m?.requirements?.length ? (<><h3 className="h3">Requirements</h3><ul className="ticks">{m.requirements.map((x) => <li key={x}>{x}</li>)}</ul></>) : null}
          <dl className="facts mono small">
            <dt>Format</dt><dd>{m?.format || "—"}</dd>
            <dt>Rights granted</dt><dd>{m?.rights || "Commercial training license to the requesting team"}</dd>
            <dt>Escrow</dt><dd>{fmt(price * (a.maxItems - a.approved))} {sym} locked in program vault</dd>
            <dt>Duplicate guard</dt><dd>Each file's SHA-256 can be submitted once</dd>
          </dl>

          {isBuyer && (
            <>
              <h3 className="h3 mt">Review submissions <span className="muted small">— you are the requester</span></h3>
              {subs.length === 0 && <p className="muted">No submissions yet.</p>}
              <div className="subs">
                {subs.map((s) => (
                  <div key={s.pk.toBase58()} className="sub">
                    {s.meta?.preview && previewUrl(s.meta.preview) && (s.meta.preview.mime.startsWith("video/") ? <video src={previewUrl(s.meta.preview)!} controls muted /> : <img src={previewUrl(s.meta.preview)!} />)}
                    <div className="grow">
                      <div className="mono small">{short(s.a.contributor)} · <span className={s.a.status === 1 ? "acid" : s.a.status === 0 ? "" : "muted"}>{SUB_STATUS[s.a.status]}</span></div>
                      <p className="small">{s.meta?.note || <span className="muted">No note</span>}</p>
                      <div className="mono muted tiny break">sha256 {toHex(s.a.contentHash)}</div>
                    </div>
                    <div className="col gap-s">
                      <button className="btn btn-line sm" onClick={() => viewFile(s)}>Open file</button>
                      {s.a.status === 0 && a.open && (
                        <>
                          <button className="btn btn-acid sm" disabled={!!busy} onClick={() => review(s, true)}>{busy === s.pk.toBase58() ? "…" : `Approve · pay ${fmt(reward)}`}</button>
                          <button className="btn btn-ghost sm" disabled={!!busy} onClick={() => review(s, false)}>Reject</button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {a.open && a.buyer.equals(me!) && (
                <button className="btn btn-danger sm mt" disabled={!!busy} onClick={close}>Close request & refund unspent escrow</button>
              )}
            </>
          )}
        </div>

        <aside className="panel">
          <div className="eyebrow mono">YOUR REWARD</div>
          <div className="reward">
            <span className="big">{fmt(reward)} <small>{sym}</small></span>
            <span className="muted small">per approved contribution</span>
          </div>
          <div className="bar"><i style={{ width: `${(a.approved / a.maxItems) * 100}%` }} /></div>
          <div className="mono small muted">{a.approved}/{a.maxItems} approved · {a.submitted} submitted</div>
          {!a.open ? (
            <div className="notice">This request is closed.</div>
          ) : (
            <div className="submit-box">
              <label className="drop">
                <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                {file ? <span>{file.name} · {(file.size / 1e6).toFixed(1)} MB</span> : <span>Drop or choose your recording</span>}
              </label>
              <textarea className="input" rows={3} placeholder="Context: what you did, what went wrong, what you corrected…" value={note} onChange={(e) => setNote(e.target.value)} />
              <label className="check small">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                I recorded this myself, only consenting people appear, and I grant the rights stated in this request upon approval.
              </label>
              <button className="btn btn-acid full" disabled={!!busy || !file || !consent} onClick={submit}>
                {busy === "submit" ? "Hashing · uploading · signing…" : "Submit on-chain"}
              </button>
              <p className="fine mono small muted">The file's SHA-256 is recorded on-chain as proof of authorship. The file itself is only released to the requester after you sign.</p>
            </div>
          )}
          {mine.length > 0 && (
            <div className="owner-box">
              <div className="eyebrow mono">YOUR SUBMISSIONS</div>
              {mine.map((s) => (
                <div key={s.pk.toBase58()} className="row between small">
                  <span className="mono">{toHex(s.a.contentHash).slice(0, 10)}… · <span className={s.a.status === 1 ? "acid" : ""}>{SUB_STATUS[s.a.status]}</span></span>
                  {s.a.status === 0 && <button className="link-btn" disabled={!!busy} onClick={() => withdraw(s)}>Withdraw</button>}
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
