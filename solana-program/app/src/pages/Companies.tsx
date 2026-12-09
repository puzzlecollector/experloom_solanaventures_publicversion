import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { BN } from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { useBalances, useBump, useCfg, useProgram } from "../lib/data";
import { putMeta } from "../lib/api";
import type { RequestMeta } from "../lib/api";
import { ata, errText, explorerTx, fmt, pda, send, toUnits } from "../lib/chain";
import { useToast } from "../components/Toast";

const PRESETS = [
  {
    title: "Korean kitchen: cut, fold, plate",
    category: "Egocentric video",
    description: "First-person video of everyday Korean kitchen tasks — trimming vegetables, folding a towel, plating banchan with chopsticks. We need natural hand-object interaction in small, real home kitchens, including mistakes and corrections.",
    requirements: "Chest- or head-mounted phone, hands visible the whole time\n3–8 minute continuous clip, one task per clip\nNarrate or note one correction you made\nNo faces of non-consenting people, no addresses",
    format: "MP4 · 1080p · 30fps+ · egocentric",
    rights: "Commercial training license to the requester. Contributor keeps attribution.",
  },
  {
    title: "Busan market: handling a slippery catch",
    category: "Human demonstration",
    description: "Experienced fishmongers at Jagalchi or similar markets demonstrating how to grip, gut and portion slippery fish. Grip adjustments and recoveries are the most valuable moments for dexterous manipulation research.",
    requirements: "Hands and object clearly in frame\nShow at least one regrip or slip recovery\nVerbal or written note on grip choice",
    format: "MP4 · egocentric or fixed overhead",
    rights: "Commercial training license to the requester.",
  },
];

export default function Companies() {
  const cfg = useCfg();
  const program = useProgram();
  const { connection } = useConnection();
  const wallet = useWallet();
  const { setVisible } = useWalletModal();
  const toast = useToast();
  const { bump } = useBump();
  const bal = useBalances();
  const nav = useNavigate();
  const [f, setF] = useState({
    title: "", company: "", category: "Egocentric video", description: "", requirements: "", format: "", rights: "",
    currency: "USDC" as "USDC" | "LHX", price: "40", reward: "24", slots: "10",
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value });

  const price = Number(f.price) || 0;
  const reward = Number(f.reward) || 0;
  const slots = Math.max(0, Math.floor(Number(f.slots) || 0));
  const floor = reward * (1 + cfg.minMarginBps / 10000);
  const marginOk = price >= floor && reward > 0;
  const total = price * slots;

  const create = async () => {
    const me = wallet.publicKey;
    if (!me) return setVisible(true);
    setBusy(true);
    try {
      if (!f.title.trim()) throw new Error("Give the request a title");
      if (!marginOk) throw new Error(`Buyer price must be at least ${fmt(floor)} (reward + ${cfg.minMarginBps / 100}%)`);
      if (bal && bal[f.currency] < total) throw new Error(`You need ${fmt(total)} ${f.currency} to escrow — use "+ Test tokens"`);
      const meta: RequestMeta = {
        kind: "request", title: f.title.trim(), company: f.company.trim() || "Independent AI team", category: f.category,
        description: f.description.trim(), requirements: f.requirements.split("\n").map((s) => s.trim()).filter(Boolean),
        format: f.format.trim(), rights: f.rights.trim(),
      };
      const { uri } = await putMeta(meta);
      const id = new BN(Date.now());
      const mint = new PublicKey(cfg.mints[f.currency]);
      const reqPk = pda.request(me, id);
      const ix = await program.methods
        .createRequest(id, toUnits(price), toUnits(reward), slots, uri)
        .accounts({ buyer: me, config: pda.config(), mint, request: reqPk, vault: ata(mint, reqPk), buyerAta: ata(mint, me) })
        .instruction();
      const sig = await send(connection, wallet, [ix]);
      toast("ok", `Request live — ${fmt(total)} ${f.currency} escrowed`, explorerTx(cfg, sig));
      bump();
      nav(`/requests/${reqPk.toBase58()}`);
    } catch (e: any) {
      toast("err", errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wrap pad">
      <div className="eyebrow mono">FOR AI TEAMS</div>
      <h1 className="h1">
        The person who can do it.
        <br />
        <span className="acid">The data your robot needs.</span>
      </h1>
      <div className="three mt">
        <div className="pillar"><div className="num mono">01</div><h3>Escrow, then collect</h3><p>Your budget sits in a program vault, not our bank account. Contributors see funds are real before they record.</p></div>
        <div className="pillar"><div className="num mono">02</div><h3>Pay only for approved data</h3><p>You approve each contribution. Approval pays the contributor and the platform in one transaction. Close anytime to recover the rest.</p></div>
        <div className="pillar"><div className="num mono">03</div><h3>Provenance you can audit</h3><p>Every file has an on-chain SHA-256, a contributor wallet and a consent record. Duplicate files are rejected by the program.</p></div>
      </div>

      <div className="form-card mt">
        <div className="row between wrap-row">
          <h2 className="h2 sm">Post a data request</h2>
          <div className="pills">
            {PRESETS.map((p) => (
              <button key={p.title} className="pill" onClick={() => setF({ ...f, ...p })}>Use example: {p.title.split(":")[0]}</button>
            ))}
          </div>
        </div>
        <div className="form-grid">
          <div className="full"><label className="lbl">Title</label><input className="input" value={f.title} onChange={set("title")} placeholder="What should people record?" /></div>
          <div><label className="lbl">Team / company</label><input className="input" value={f.company} onChange={set("company")} placeholder="e.g. Humanoid lab" /></div>
          <div><label className="lbl">Category</label>
            <select className="input" value={f.category} onChange={set("category")}>
              {["Egocentric video", "Human demonstration", "First-person perspective", "Speech & language", "Professional judgment", "Robotics"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="full"><label className="lbl">Description</label><textarea className="input" rows={4} value={f.description} onChange={set("description")} /></div>
          <div className="full"><label className="lbl">Requirements (one per line)</label><textarea className="input" rows={4} value={f.requirements} onChange={set("requirements")} /></div>
          <div><label className="lbl">Format</label><input className="input" value={f.format} onChange={set("format")} placeholder="MP4 · 1080p · egocentric" /></div>
          <div><label className="lbl">Rights granted on approval</label><input className="input" value={f.rights} onChange={set("rights")} placeholder="Commercial training license" /></div>
        </div>

        <div className="econ">
          <div><label className="lbl">Currency</label>
            <div className="pills">{(["USDC", "LHX"] as const).map((c) => <button key={c} className={`pill ${f.currency === c ? "on" : ""}`} onClick={() => setF({ ...f, currency: c })}>{c}</button>)}</div>
          </div>
          <div><label className="lbl">You pay per item</label><input className="input" value={f.price} onChange={set("price")} /></div>
          <div><label className="lbl">Contributor receives</label><input className="input" value={f.reward} onChange={set("reward")} /></div>
          <div><label className="lbl">Items</label><input className="input" value={f.slots} onChange={set("slots")} /></div>
        </div>
        <div className="econ-sum mono small">
          <span>Escrow now: <b>{fmt(total)} {f.currency}</b></span>
          <span>Platform margin per item: <b className={marginOk ? "acid" : "err"}>{fmt(Math.max(0, price - reward))} {f.currency}</b> ({price > 0 ? Math.round(((price - reward) / price) * 100) : 0}%)</span>
          <span className={marginOk ? "muted" : "err"}>Program minimum: {fmt(floor)} per item</span>
        </div>
        <button className="btn btn-acid" disabled={busy || slots === 0} onClick={create}>{busy ? "Confirm in wallet…" : `Escrow ${fmt(total)} ${f.currency} & publish`}</button>
      </div>
    </div>
  );
}
