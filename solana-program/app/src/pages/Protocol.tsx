import { useCfg } from "../lib/data";
import { explorerAddr } from "../lib/chain";

export default function Protocol() {
  const cfg = useCfg();
  const fee = cfg.feeBps / 100;
  const ex = 120;
  return (
    <div className="wrap pad">
      <div className="eyebrow mono">INSIDE THE PROTOCOL</div>
      <h1 className="h1">One purchase.<br /><span className="acid">Value routed back to its source.</span></h1>
      <p className="lede">Experloom is a single Solana program. It holds escrow, records ownership and consent, and splits every payment atomically — the platform cannot skip the creator's share.</p>

      <h2 className="h2 sm mt">Track 1 · Paid tasks</h2>
      <div className="flow">
        <div className="flow-step"><span className="mono acid">01</span><h4>AI team escrows</h4><p>Buyer price × items goes into a vault owned by the request account. The program rejects a price below reward + {cfg.minMarginBps / 100}%.</p></div>
        <div className="flow-step"><span className="mono acid">02</span><h4>Contributor submits</h4><p>The file's SHA-256 becomes the submission's address. The same file can't be paid twice.</p></div>
        <div className="flow-step"><span className="mono acid">03</span><h4>Approval pays</h4><p>One transaction: reward → contributor, spread → treasury. Withdrawn submissions can't be approved.</p></div>
        <div className="flow-step"><span className="mono acid">04</span><h4>Close & refund</h4><p>The buyer closes anytime and the unspent escrow returns.</p></div>
      </div>

      <h2 className="h2 sm mt">Track 2 · Any experience</h2>
      <div className="flow">
        <div className="flow-step"><span className="mono acid">01</span><h4>Register</h4><p>Content hash, terms, royalty (≤ {cfg.maxRoyaltyBps / 100}%) and allowed uses are written to an experience account.</p></div>
        <div className="flow-step"><span className="mono acid">02</span><h4>License</h4><p>Research, commercial training or evaluation. Each license is its own on-chain record the creator can audit.</p></div>
        <div className="flow-step"><span className="mono acid">03</span><h4>Sell ownership</h4><p>Owner changes; the creator field never does. A resale requires the creator's resale consent.</p></div>
        <div className="flow-step"><span className="mono acid">04</span><h4>Royalties forever</h4><p>On resale: {fee}% platform, creator royalty, remainder to the seller — enforced, not optional.</p></div>
      </div>

      <div className="split mt">
        <div className="form-card">
          <div className="eyebrow mono">EXAMPLE · RESALE OF {ex} USDC WITH 5% ROYALTY</div>
          <div className="split-table mono">
            <span>Seller</span><span>{ex * (1 - fee / 100 - 0.05)} USDC</span>
            <span>Creator royalty</span><span className="acid">{ex * 0.05} USDC</span>
            <span>Platform</span><span>{(ex * fee) / 100} USDC</span>
          </div>
        </div>
        <div className="form-card">
          <div className="eyebrow mono">SOVEREIGNTY</div>
          <p>Ownership can move. <b className="acid">Consent stays with the human source.</b> Only the creator can narrow allowed uses or revoke consent, which blocks every new sale and license. Full files are released only to wallets the chain says hold a right — creator, owner, licensee or the requester — after a signed challenge.</p>
        </div>
      </div>

      <h2 className="h2 sm mt">Live parameters</h2>
      <dl className="facts mono small">
        <dt>Network</dt><dd>Solana {cfg.cluster}</dd>
        <dt>Program</dt><dd><a href={explorerAddr(cfg, cfg.programId)} target="_blank" rel="noreferrer">{cfg.programId} ↗</a></dd>
        <dt>Platform fee</dt><dd>{fee}%</dd>
        <dt>Minimum task margin</dt><dd>{cfg.minMarginBps / 100}%</dd>
        <dt>Max creator royalty</dt><dd>{cfg.maxRoyaltyBps / 100}%</dd>
        <dt>Payment tokens</dt><dd>USDC · LHX (SPL)</dd>
        <dt>Treasury</dt><dd>{cfg.treasury}</dd>
      </dl>
    </div>
  );
}
