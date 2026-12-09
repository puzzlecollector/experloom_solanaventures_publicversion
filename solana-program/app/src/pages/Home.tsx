import { Link } from "react-router-dom";
import { useExperiences, useRequests, useCfg } from "../lib/data";
import { ExperienceCard, RequestCard } from "../components/Cards";

export default function Home() {
  const { rows: exps } = useExperiences();
  const { rows: reqs } = useRequests();
  const cfg = useCfg();
  const fee = cfg.feeBps / 100;
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div className="eyebrow mono">HUMAN SOURCE · ON-CHAIN VALUE · SOLANA</div>
          <h1 className="display">
            You lived it.
            <br />
            <span className="acid">AI needs it.</span>
          </h1>
          <p className="lede">
            Your hands, your route, your voice, your judgment. Turn what you know into an asset AI teams can license — with consent
            that stays yours and payouts that settle on Solana in seconds.
          </p>
          <div className="row gap">
            <Link to="/requests" className="btn btn-acid">
              Find your first paid task
            </Link>
            <Link to="/explore" className="btn btn-ghost">
              Explore human data
            </Link>
          </div>
        </div>
        <div className="hero-ticker mono">
          <span>EGOCENTRIC VIDEO</span>
          <span>HUMAN DEMONSTRATION</span>
          <span>FIRST-PERSON ROUTES</span>
          <span>NATURAL SPEECH</span>
          <span>PROFESSIONAL JUDGMENT</span>
          <span>ROBOT GRASP DATA</span>
          <span>EGOCENTRIC VIDEO</span>
          <span>HUMAN DEMONSTRATION</span>
        </div>
      </section>

      <section className="wrap pad">
        <div className="split">
          <div>
            <div className="eyebrow mono">THE MISSING CONNECTION</div>
            <h2 className="h2">
              We create the intelligence.
              <br />
              <span className="acid">Let's share in its value.</span>
            </h2>
          </div>
          <p className="lede">
            Robots and models are learning from human demonstrations. The people behind those demonstrations are usually paid once,
            by the hour, and never again. Experloom records the human source on-chain, enforces the rights they choose, and routes
            value back on every license and every resale.
          </p>
        </div>
        <div className="three">
          <div className="pillar">
            <div className="num mono">01</div>
            <h3>Paid tasks for AI teams</h3>
            <p>
              Robotics and AI labs escrow a budget for the data they need. Approved contributions are paid instantly. The program
              enforces that the buyer price covers the contributor reward plus a {cfg.minMarginBps / 100}% minimum margin.
            </p>
          </div>
          <div className="pillar">
            <div className="num mono">02</div>
            <h3>Any experience, owned</h3>
            <p>
              Register an experience as a transferable asset. Sell ownership or license it per use. Every trade routes a {fee}%
              platform fee and a creator royalty — enforced by the program, not by goodwill.
            </p>
          </div>
          <div className="pillar">
            <div className="num mono">03</div>
            <h3>Sovereignty by default</h3>
            <p>
              Ownership can move. Consent stays with the human source. Only the creator can narrow allowed uses or revoke — and
              every license ever sold is visible on-chain.
            </p>
          </div>
        </div>
      </section>

      <section className="wrap pad">
        <div className="sec-head">
          <div>
            <div className="eyebrow mono">OPEN REQUESTS</div>
            <h2 className="h2">Something they need.</h2>
          </div>
          <Link to="/requests" className="link-arrow">
            All paid tasks →
          </Link>
        </div>
        <div className="grid">
          {reqs === null && <div className="skeleton" />}
          {reqs?.filter((r) => r.a.open).slice(0, 3).map((r) => <RequestCard key={r.pk.toBase58()} r={r} />)}
          {reqs?.length === 0 && <p className="muted">No open requests yet.</p>}
        </div>
      </section>

      <section className="wrap pad">
        <div className="sec-head">
          <div>
            <div className="eyebrow mono">THE KNOWLEDGE EXCHANGE</div>
            <h2 className="h2">Something you know.</h2>
          </div>
          <Link to="/explore" className="link-arrow">
            Explore experiences →
          </Link>
        </div>
        <div className="grid">
          {exps === null && <div className="skeleton" />}
          {exps?.slice(0, 6).map((r) => <ExperienceCard key={r.pk.toBase58()} r={r} />)}
          {exps?.length === 0 && <p className="muted">No experiences yet — be the first.</p>}
        </div>
      </section>

      <section className="band">
        <div className="wrap band-inner">
          <h2 className="display sm">
            The future of AI
            <br />
            <span className="acid">has a human source.</span>
          </h2>
          <div className="row gap">
            <Link to="/contribute" className="btn btn-acid">
              Sell an experience +
            </Link>
            <Link to="/companies" className="btn btn-ghost">
              Post a data request
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
