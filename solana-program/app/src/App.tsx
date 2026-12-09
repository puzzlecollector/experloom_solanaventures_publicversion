import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useBalances, useBump, useCfg } from "./lib/data";
import { faucet } from "./lib/api";
import { fmt } from "./lib/chain";
import { useToast } from "./components/Toast";
import Home from "./pages/Home";
import Explore from "./pages/Explore";
import ExperienceDetail from "./pages/ExperienceDetail";
import Requests from "./pages/Requests";
import RequestDetail from "./pages/RequestDetail";
import Companies from "./pages/Companies";
import Contribute from "./pages/Contribute";
import Workspace from "./pages/Workspace";
import Protocol from "./pages/Protocol";

function WalletBar() {
  const { publicKey } = useWallet();
  const bal = useBalances();
  const cfg = useCfg();
  const toast = useToast();
  const { bump } = useBump();
  const [busy, setBusy] = useState(false);
  if (!publicKey) return null;
  return (
    <div className="walletbar mono">
      {bal && (
        <span>
          {fmt(bal.USDC)} USDC · {fmt(bal.LHX)} LHX · {bal.SOL.toFixed(3)} SOL
        </span>
      )}
      {cfg.cluster !== "mainnet" && (
        <button
          className="link-btn"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await faucet(publicKey.toBase58());
              toast("ok", "1,000 test USDC + 1,000 test LHX sent");
              setTimeout(bump, 1200);
            } catch (e: any) {
              toast("err", e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Sending…" : "+ Test tokens"}
        </button>
      )}
    </div>
  );
}

export default function App() {
  const loc = useLocation();
  const cfg = useCfg();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
    setOpen(false);
  }, [loc.pathname]);
  return (
    <>
      <header className="nav">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          Experloom
        </Link>
        <nav className={open ? "open" : ""}>
          <NavLink to="/explore">Buy experiences</NavLink>
          <NavLink to="/requests">Find paid tasks</NavLink>
          <NavLink to="/companies">For AI teams</NavLink>
          <NavLink to="/protocol">Protocol</NavLink>
          <NavLink to="/workspace">Workspace</NavLink>
        </nav>
        <div className="nav-right">
          <Link to="/contribute" className="btn btn-acid sm">
            Sell an experience +
          </Link>
          <WalletMultiButton />
          <button className="burger" aria-label="Menu" onClick={() => setOpen((o) => !o)}>
            ☰
          </button>
        </div>
      </header>
      <WalletBar />
      {cfg.cluster !== "mainnet" && (
        <div className="netbanner mono">
          SOLANA {cfg.cluster.toUpperCase()} · real on-chain transactions with test tokens
        </div>
      )}
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/experience/:id" element={<ExperienceDetail />} />
          <Route path="/requests" element={<Requests />} />
          <Route path="/requests/:id" element={<RequestDetail />} />
          <Route path="/companies" element={<Companies />} />
          <Route path="/contribute" element={<Contribute />} />
          <Route path="/workspace" element={<Workspace />} />
          <Route path="/protocol" element={<Protocol />} />
          <Route path="*" element={<div className="wrap pad"><h2>Not found</h2></div>} />
        </Routes>
      </main>
      <footer className="foot">
        <div className="wrap foot-grid">
          <div>
            <div className="brand">Experloom</div>
            <p className="muted">Human intelligence. Human ownership. Built on Solana.</p>
          </div>
          <div className="mono muted small">
            PROGRAM {cfg.programId.slice(0, 8)}… · FEE {cfg.feeBps / 100}% · MIN TASK MARGIN {cfg.minMarginBps / 100}%
          </div>
        </div>
      </footer>
    </>
  );
}
