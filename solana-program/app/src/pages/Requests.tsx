import { Link } from "react-router-dom";
import { useRequests } from "../lib/data";
import { RequestCard } from "../components/Cards";

export default function Requests() {
  const { rows, err } = useRequests();
  const open = (rows || []).filter((r) => r.a.open);
  const closed = (rows || []).filter((r) => !r.a.open);
  return (
    <div className="wrap pad">
      <div className="eyebrow mono">FIND PAID TASKS</div>
      <h1 className="h1">
        Your next chapter starts here.
        <br />
        <span className="acid">Paid the moment it's approved.</span>
      </h1>
      <p className="lede">
        AI and robotics teams escrow their budget on-chain before you record anything. Approval releases your reward straight to
        your wallet — no invoices, no 30-day terms.
      </p>
      <div className="row gap mb">
        <Link to="/companies" className="btn btn-ghost sm">Post a request for your team →</Link>
      </div>
      {err && <p className="err">{err}</p>}
      <div className="grid">
        {rows === null && !err && (<><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></>)}
        {open.map((r) => <RequestCard key={r.pk.toBase58()} r={r} />)}
      </div>
      {rows && open.length === 0 && <p className="muted">No open requests right now.</p>}
      {closed.length > 0 && (
        <>
          <h3 className="h3 mt">Closed</h3>
          <div className="grid dim">{closed.map((r) => <RequestCard key={r.pk.toBase58()} r={r} />)}</div>
        </>
      )}
    </div>
  );
}
