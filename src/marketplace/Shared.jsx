import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleDollarSign,
  FileCheck2,
  Plus,
  ShoppingBag,
  Sparkles,
  Target,
} from 'lucide-react'
import { tr } from '../locale'
import { Reveal, IndexLabel } from '../story'
import { DevnetNotice } from '../live/UI'

export function DemoNotice() {
  return <DevnetNotice />
}

export function MarketNav({ active }) {
  return (
    <nav className="market-nav" aria-label={tr('Marketplace paths')}>
      <Link
        className={active === 'experiences' ? 'active' : ''}
        aria-current={active === 'experiences' ? 'page' : undefined}
        to="/explore#knowledge-market"
      >
        <ShoppingBag size={18} />
        {tr('Buy experiences')}
      </Link>
      <Link
        className={active === 'tasks' ? 'active' : ''}
        aria-current={active === 'tasks' ? 'page' : undefined}
        to="/requests#request-board"
      >
        <Target size={18} />
        {tr('Find paid tasks')}
      </Link>
      <Link
        className={active === 'companies' ? 'active' : ''}
        aria-current={active === 'companies' ? 'page' : undefined}
        to="/companies#company-console"
      >
        <Plus size={18} />
        {tr('For AI teams')}
      </Link>
    </nav>
  )
}

export function TaskSteps({ status }) {
  const current =
    status === 'Paid'
      ? 3
      : ['Submitted', 'Changes requested', 'Rejected'].includes(status)
        ? 2
        : status === 'Interested'
          ? 1
          : 0
  return (
    <ol className="task-steps" aria-label={tr('Task progress')}>
      {['Join the task', 'Share your experience', 'Company review', 'Get paid'].map((label, i) => (
        <li
          key={label}
          className={i <= current ? 'reached' : ''}
          aria-current={i === current ? 'step' : undefined}
        >
          <span>{i < current ? <Check size={16} /> : String(i + 1).padStart(2, '0')}</span>
          <strong>{tr(label)}</strong>
        </li>
      ))}
    </ol>
  )
}

export function MarketplacePaths() {
  return (
    <section id="two-ways-to-earn" className="market-paths">
      <Reveal>
        <IndexLabel number="↗">{tr('TWO WAYS YOUR EXPERIENCE CREATES VALUE')}</IndexLabel>
        <div className="market-paths-heading">
          <h2>
            {tr('What you know.')}
            <br />
            <em>{tr('What they need.')}</em>
          </h2>
          <p>
            {tr(
              'Offer an experience you already have. Or answer a paid request from an AI team. You choose the contribution and the terms.',
            )}
          </p>
        </div>
      </Reveal>
      <div className="market-path-grid">
        <Reveal>
          <article className="market-path-card">
            <img src="/media/story/v4-expertise.webp" alt="" loading="lazy" />
            <div className="market-path-copy">
              <span className="market-kicker">{tr('01 / YOU SET THE OFFER')}</span>
              <h3>{tr('Sell what you know.')}</h3>
              <p>
                {tr(
                  'Your footage, skills, insight, or lived experience. Add context, choose the rights, and set a price in SOL.',
                )}
              </p>
              <div className="market-path-flow">
                <span>{tr('Your experience')}</span>
                <ArrowRight size={17} />
                <span>{tr('AI buyer')}</span>
                <ArrowRight size={17} />
                <span>SOL</span>
              </div>
              <Link className="cinema-button" to="/contribute#contribution-studio">
                {tr('Sell an experience')}
                <ArrowUpRight size={19} />
              </Link>
              <Link className="market-text-link" to="/explore#knowledge-market">
                {tr('See what people can offer')}
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </article>
        </Reveal>
        <Reveal>
          <article className="market-path-card market-path-demand">
            <img src="/media/story/v4-tasks.webp" alt="" loading="lazy" />
            <div className="market-path-copy">
              <span className="market-kicker">{tr('02 / A COMPANY SETS THE TASK')}</span>
              <h3>{tr('Do what they need.')}</h3>
              <p>
                {tr(
                  'A clear brief. A reward set upfront. Join a task, submit your work, and get paid in USDC, USDT or SOL when the company accepts it.',
                )}
              </p>
              <div className="market-path-flow">
                <span>{tr('Funded task')}</span>
                <ArrowRight size={17} />
                <span>{tr('Your contribution')}</span>
                <ArrowRight size={17} />
                <span>USDC · USDT · SOL</span>
              </div>
              <Link className="cinema-button" to="/requests#request-board">
                {tr('Find paid tasks')}
                <ArrowUpRight size={19} />
              </Link>
              <Link className="market-text-link" to="/companies?create=1">
                {tr('Post a task for your team')}
                <Plus size={16} />
              </Link>
            </div>
          </article>
        </Reveal>
      </div>
      <div className="market-path-promise">
        <FileCheck2 size={24} />
        <p>
          <strong>{tr('Human experience. Clear terms. A traceable exchange.')}</strong>
          <span>
            {tr(
              'SOL, USDC or USDT carries the payment through the Experloom program. The on-chain experience record carries the agreed rights. Encrypted source files are stored on IPFS.',
            )}
          </span>
        </p>
        <CircleDollarSign size={32} />
      </div>
    </section>
  )
}
