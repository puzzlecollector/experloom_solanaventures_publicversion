import { Link } from "react-router-dom";
import type { Row } from "../lib/data";
import { useCfg } from "../lib/data";
import type { ExperienceMeta, RequestMeta } from "../lib/api";
import { fmt, fromUnits, short, symbolOf } from "../lib/chain";
import { Art } from "./Art";

export function ExperienceCard({ r }: { r: Row<any, ExperienceMeta> }) {
  const cfg = useCfg();
  const sym = symbolOf(cfg, r.a.mint);
  const prices = (r.a.licensePrices as any[]).map(fromUnits).filter((p) => p > 0);
  const from = prices.length ? Math.min(...prices) : null;
  const sale = fromUnits(r.a.salePrice);
  const m = r.meta;
  return (
    <Link to={`/experience/${r.pk.toBase58()}`} className="card">
      <div className="card-art">
        <Art id={r.pk.toBase58()} preview={m?.preview} label={m?.title} />
        <span className="chip mono">{(m?.category || "Experience").toUpperCase()}</span>
        {r.a.consentRevoked && <span className="chip chip-red mono">CONSENT REVOKED</span>}
      </div>
      <div className="card-body">
        <h3>{m?.title || "Untitled experience"}</h3>
        <p className="muted clamp2">{m?.subtitle || m?.description}</p>
        <div className="card-foot mono">
          <span>{from !== null ? `License from ${fmt(from)} ${sym}` : "No licenses"}</span>
          <span>{sale > 0 ? `Own · ${fmt(sale)} ${sym}` : "Not for sale"}</span>
        </div>
        <div className="card-foot mono muted small">
          <span>by {m?.creatorName || short(r.a.creator)}</span>
          <span>
            {r.a.licenses} licenses · {r.a.sales} sales
          </span>
        </div>
      </div>
    </Link>
  );
}

export function RequestCard({ r }: { r: Row<any, RequestMeta> }) {
  const cfg = useCfg();
  const sym = symbolOf(cfg, r.a.mint);
  const m = r.meta;
  const left = r.a.maxItems - r.a.approved;
  const pct = Math.round((r.a.approved / r.a.maxItems) * 100);
  return (
    <Link to={`/requests/${r.pk.toBase58()}`} className="card req">
      <div className="card-body">
        <div className="row between mono small">
          <span className="acid">{(m?.category || "Request").toUpperCase()}</span>
          <span className={r.a.open ? "" : "muted"}>{r.a.open ? `${left} SLOTS LEFT` : "CLOSED"}</span>
        </div>
        <h3>{m?.title || "Untitled request"}</h3>
        <p className="muted clamp3">{m?.description}</p>
        <div className="reward">
          <span className="big">
            {fmt(fromUnits(r.a.reward))} <small>{sym}</small>
          </span>
          <span className="muted small">per approved contribution · paid instantly</span>
        </div>
        <div className="bar">
          <i style={{ width: `${pct}%` }} />
        </div>
        <div className="card-foot mono muted small">
          <span>{m?.company || short(r.a.buyer)}</span>
          <span>
            {r.a.approved}/{r.a.maxItems} approved · {r.a.submitted} submitted
          </span>
        </div>
      </div>
    </Link>
  );
}
