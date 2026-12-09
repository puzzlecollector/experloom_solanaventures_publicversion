import { useMemo, useState } from "react";
import { useExperiences } from "../lib/data";
import { ExperienceCard } from "../components/Cards";

export default function Explore() {
  const { rows, err } = useExperiences();
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const cats = useMemo(() => ["All", ...Array.from(new Set((rows || []).map((r) => r.meta?.category).filter(Boolean) as string[]))], [rows]);
  const list = (rows || []).filter(
    (r) =>
      (cat === "All" || r.meta?.category === cat) &&
      (!q || `${r.meta?.title} ${r.meta?.description} ${r.meta?.subtitle}`.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <div className="wrap pad">
      <div className="eyebrow mono">BUY EXPERIENCES</div>
      <h1 className="h1">
        Room for a new perspective.
        <br />
        <span className="acid">Useful knowledge. Clear terms.</span>
      </h1>
      <p className="lede">Every asset carries its human source, the rights on offer and its full on-chain trade history.</p>
      <div className="filters">
        <input className="input" placeholder="Search experiences…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="pills">
          {cats.map((c) => (
            <button key={c} className={`pill ${c === cat ? "on" : ""}`} onClick={() => setCat(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>
      {err && <p className="err">{err}</p>}
      <div className="grid">
        {rows === null && !err && (
          <>
            <div className="skeleton" />
            <div className="skeleton" />
            <div className="skeleton" />
          </>
        )}
        {list.map((r) => (
          <ExperienceCard key={r.pk.toBase58()} r={r} />
        ))}
      </div>
      {rows && list.length === 0 && <p className="muted">Nothing matches.</p>}
    </div>
  );
}
