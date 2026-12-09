import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { BN } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { useBump, useCfg, useProgram } from "../lib/data";
import { putMeta, uploadFile } from "../lib/api";
import type { ExperienceMeta } from "../lib/api";
import { errText, explorerTx, pda, send, sha256, toHex, toUnits, TIERS, USE } from "../lib/chain";
import { useToast } from "../components/Toast";

const CATS = ["Egocentric video", "Human demonstration", "First-person perspective", "Speech & language", "Professional judgment", "Robotics", "Other"];

export default function Contribute() {
  const cfg = useCfg();
  const program = useProgram();
  const { connection } = useConnection();
  const wallet = useWallet();
  const { setVisible } = useWalletModal();
  const toast = useToast();
  const { bump } = useBump();
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<File | null>(null);
  const [f, setF] = useState({
    title: "", subtitle: "", category: "Human demonstration", description: "", creatorName: "",
    situation: "", action: "", outcome: "", reflection: "", includes: "",
    currency: "USDC" as "USDC" | "LHX", sale: "120", l0: "15", l1: "45", l2: "10", royalty: "5",
  });
  const [uses, setUses] = useState(USE.RESEARCH | USE.COMMERCIAL | USE.EVAL | USE.RESALE);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState("");
  const set = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value });
  const maxRoy = cfg.maxRoyaltyBps / 100;

  const publish = async () => {
    const me = wallet.publicKey;
    if (!me) return setVisible(true);
    try {
      if (!f.title.trim()) throw new Error("Add a title");
      if (!file) throw new Error("Attach your recording, writing or demonstration");
      const roy = Math.round((Number(f.royalty) || 0) * 100);
      if (roy > cfg.maxRoyaltyBps) throw new Error(`Royalty can be at most ${maxRoy}%`);
      setBusy("Hashing your file…");
      const hash = await sha256(await file.arrayBuffer());
      setBusy("Uploading (private)…");
      const media = await uploadFile(file, false);
      if (media.sha256 !== toHex(hash)) throw new Error("Upload hash mismatch");
      const prev = preview ? await uploadFile(preview, true) : null;
      const meta: ExperienceMeta = {
        kind: "experience", title: f.title.trim(), subtitle: f.subtitle.trim(), category: f.category, description: f.description.trim(),
        story: { situation: f.situation.trim(), action: f.action.trim(), outcome: f.outcome.trim(), reflection: f.reflection.trim() },
        includes: f.includes.split("\n").map((s) => s.trim()).filter(Boolean), creatorName: f.creatorName.trim() || undefined,
        media: { sha256: media.sha256, mime: media.mime, size: media.size }, preview: prev,
      };
      const { uri } = await putMeta(meta);
      setBusy("Confirm in your wallet…");
      const id = new BN(Date.now());
      const mint = new PublicKey(cfg.mints[f.currency]);
      const expPk = pda.experience(me, id);
      const ix = await program.methods
        .createExperience(id, Array.from(hash), uri, toUnits(Number(f.sale) || 0), [f.l0, f.l1, f.l2].map((x) => toUnits(Number(x) || 0)), roy, uses)
        .accounts({ creator: me, config: pda.config(), mint, experience: expPk })
        .instruction();
      const sig = await send(connection, wallet, [ix]);
      toast("ok", "Your experience is published on-chain", explorerTx(cfg, sig));
      bump();
      nav(`/experience/${expPk.toBase58()}`);
    } catch (e: any) {
      toast("err", errText(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="wrap pad narrow">
      <div className="eyebrow mono">SELL AN EXPERIENCE</div>
      <h1 className="h1">
        Your perspective.
        <br />
        <span className="acid">Your boundaries.</span>
      </h1>
      <div className="steps mono small">
        {["Capture", "Context", "Rights", "Publish"].map((s, i) => (
          <button key={s} className={`stp ${step === i + 1 ? "on" : ""} ${step > i + 1 ? "done" : ""}`} onClick={() => setStep(i + 1)}>
            0{i + 1} {s}
          </button>
        ))}
      </div>

      {step === 1 && (
        <div className="form-card">
          <h2 className="h2 sm">Capture what happened.</h2>
          <p className="muted">Text, video, audio, images, action traces. The full file stays private — only license holders and owners can open it.</p>
          <label className="drop big">
            <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            {file ? <span>{file.name} · {(file.size / 1e6).toFixed(1)} MB</span> : <span>Drop or choose your data file</span>}
          </label>
          <label className="lbl">Optional public preview (image or short video — shown on the marketplace)</label>
          <label className="drop">
            <input type="file" accept="image/*,video/*" onChange={(e) => setPreview(e.target.files?.[0] || null)} />
            {preview ? <span>{preview.name}</span> : <span>Choose a preview</span>}
          </label>
          <div className="form-grid">
            <div className="full"><label className="lbl">Title</label><input className="input" value={f.title} onChange={set("title")} placeholder="The feel of the clay" /></div>
            <div className="full"><label className="lbl">One-line hook</label><input className="input" value={f.subtitle} onChange={set("subtitle")} placeholder="Small corrections. Years of instinct." /></div>
            <div><label className="lbl">Category</label><select className="input" value={f.category} onChange={set("category")}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></div>
            <div><label className="lbl">How you want to be credited</label><input className="input" value={f.creatorName} onChange={set("creatorName")} placeholder="e.g. Experienced ceramic artist" /></div>
            <div className="full"><label className="lbl">Description</label><textarea className="input" rows={3} value={f.description} onChange={set("description")} /></div>
          </div>
          <button className="btn btn-acid" onClick={() => setStep(2)}>Next: add the context →</button>
        </div>
      )}

      {step === 2 && (
        <div className="form-card">
          <h2 className="h2 sm">What happened. What you did.<br /><span className="acid">What changed. What you learned.</span></h2>
          <div className="form-grid">
            <div className="full"><label className="lbl">01 · Situation</label><textarea className="input" rows={2} value={f.situation} onChange={set("situation")} placeholder="A bowl begins to wobble on the wheel." /></div>
            <div className="full"><label className="lbl">02 · What you did</label><textarea className="input" rows={2} value={f.action} onChange={set("action")} placeholder="Reduce the wheel speed. Support the outside wall." /></div>
            <div className="full"><label className="lbl">03 · Outcome</label><textarea className="input" rows={2} value={f.outcome} onChange={set("outcome")} placeholder="The wall stabilizes." /></div>
            <div className="full"><label className="lbl">04 · What you learned</label><textarea className="input" rows={2} value={f.reflection} onChange={set("reflection")} placeholder="Pushing harder would have made it collapse." /></div>
            <div className="full"><label className="lbl">What's included (one per line)</label><textarea className="input" rows={3} value={f.includes} onChange={set("includes")} placeholder={"24 narrated demonstration episodes\nAction, outcome and correction annotations"} /></div>
          </div>
          <button className="btn btn-acid" onClick={() => setStep(3)}>Next: choose your rights →</button>
        </div>
      )}

      {step === 3 && (
        <div className="form-card">
          <h2 className="h2 sm">Choose the rights someone can acquire.</h2>
          <label className="lbl">Paid in</label>
          <div className="pills mb">{(["USDC", "LHX"] as const).map((c) => <button key={c} className={`pill ${f.currency === c ? "on" : ""}`} onClick={() => setF({ ...f, currency: c })}>{c}</button>)}</div>
          <div className="form-grid">
            <div><label className="lbl">Ownership sale price (0 = keep ownership)</label><input className="input" value={f.sale} onChange={set("sale")} /></div>
            <div><label className="lbl">Creator royalty on resale (max {maxRoy}%)</label><input className="input" value={f.royalty} onChange={set("royalty")} /></div>
            {TIERS.map((t, i) => (
              <div key={t.key}><label className="lbl">{t.label} license (0 = off)</label><input className="input" value={(f as any)[`l${i}`]} onChange={set(`l${i}` as any)} /><p className="muted tiny">{t.desc}</p></div>
            ))}
          </div>
          <h3 className="h3">Your consent — stays with you even if ownership is sold</h3>
          {[["Research", USE.RESEARCH], ["Commercial training", USE.COMMERCIAL], ["Evaluation", USE.EVAL], ["Resale by future owners", USE.RESALE]].map(([label, bit]) => (
            <label key={label as string} className="check">
              <input type="checkbox" checked={(uses & (bit as number)) !== 0} onChange={(e) => setUses(e.target.checked ? uses | (bit as number) : uses & ~(bit as number))} />
              {label as string}
            </label>
          ))}
          <button className="btn btn-acid mt" onClick={() => setStep(4)}>Next: review →</button>
        </div>
      )}

      {step === 4 && (
        <div className="form-card">
          <h2 className="h2 sm">From an experience to an owned asset.</h2>
          <dl className="facts mono small">
            <dt>Title</dt><dd>{f.title || "—"}</dd>
            <dt>File</dt><dd>{file ? `${file.name} (private, hash on-chain)` : <span className="err">missing</span>}</dd>
            <dt>Ownership</dt><dd>{Number(f.sale) > 0 ? `${f.sale} ${f.currency}` : "Not for sale"}</dd>
            <dt>Licenses</dt><dd>{TIERS.map((t, i) => `${t.label} ${(f as any)[`l${i}`] || 0}`).join(" · ")} {f.currency}</dd>
            <dt>Royalty</dt><dd>{f.royalty}% to you on every resale</dd>
            <dt>Platform fee</dt><dd>{cfg.feeBps / 100}% per trade — you keep {100 - cfg.feeBps / 100}% of first-hand sales</dd>
          </dl>
          <label className="check">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            This is my own experience. Anyone identifiable has consented, and private details are removed.
          </label>
          <button className="btn btn-acid full" disabled={!!busy || !agree || !file} onClick={publish}>{busy || "Publish on Solana"}</button>
        </div>
      )}
    </div>
  );
}
