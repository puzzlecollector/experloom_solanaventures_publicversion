import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  CarFront,
  Hand,
  AudioLines,
  ScanEye,
  FileCheck2,
  Wallet,
  ExternalLink,
  CircleHelp,
} from 'lucide-react'
import { Scene, IndexLabel } from '../story'
import { Modal } from '../components'
import { cases, demandEvidence } from './demand'

const icons = [CarFront, Hand, AudioLines, ScanEye]

export default function DemandBoard() {
  const [selected, setSelected] = useState(0)
  const [evidence, setEvidence] = useState(false)
  const item = cases[selected]
  return (
    <>
      <Scene
        id="buyer-demand"
        name="Start with a buyer’s need"
        className="cinema-section demand-board-scene"
        travel={260}
      >
        {({ progress }) => (
          <div className="cinema-scene-inner demand-board-inner">
            <div className="cinema-topline">
              <IndexLabel number="↗" light>
                DEMAND COMES FIRST
              </IndexLabel>
              <span className="cinema-example-tag">EXAMPLE BRIEFS / DEMO REWARDS</span>
            </div>
            <div className="demand-board-heading">
              <h2>
                Someone needs
                <br />
                <em>your kind of ordinary.</em>
              </h2>
              <p>
                AI teams define what’s missing.
                <br />
                You choose a brief that fits your life.
              </p>
            </div>
            <div className="demand-board-grid">
              <div
                className="demand-selector"
                role="group"
                aria-label="Choose an example buyer need"
              >
                {cases.map((entry, i) => {
                  const Icon = icons[i]
                  return (
                    <button
                      key={entry.id}
                      className={selected === i ? 'active' : ''}
                      aria-pressed={selected === i}
                      onClick={() => setSelected(i)}
                    >
                      <span className="demand-selector-icon">
                        <Icon size={23} />
                      </span>
                      <span>
                        <small>
                          0{i + 1} / {entry.audience.toUpperCase()}
                        </small>
                        <strong>{entry.effort}</strong>
                      </span>
                      <ArrowUpRight size={20} />
                    </button>
                  )
                })}
                <button className="demand-evidence-link" onClick={() => setEvidence(true)}>
                  <CircleHelp size={17} />
                  Why would AI teams want this?
                  <ArrowUpRight size={16} />
                </button>
              </div>
              <div
                className="buyer-brief-preview"
                aria-live="polite"
                style={{ '--brief-accent': item.accent }}
              >
                <div className="buyer-brief-image">
                  <img src={`/media/story/${item.film}.webp`} alt="" loading="lazy" />
                  <span>BUYER NEED / {item.audience.toUpperCase()}</span>
                  <b>0{selected + 1}</b>
                </div>
                <div className="buyer-brief-content">
                  <div className="buyer-brief-title">
                    <div>
                      <span>THE COLLECTION BRIEF</span>
                      <h3>{item.brief}</h3>
                    </div>
                    <span className="buyer-brief-reward">
                      <strong>
                        {item.reward}
                        <small> LIVD</small>
                      </strong>
                      <small>
                        per accepted contribution
                        <br />
                        illustrative reward
                      </small>
                    </span>
                  </div>
                  <p>{item.reason}</p>
                  <ul>
                    {item.criteria.map((c) => (
                      <li key={c}>
                        <Check size={15} />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                  <Link className="cinema-button" to={`/requests?brief=${item.request}`}>
                    See the full brief
                    <ArrowUpRight size={19} />
                  </Link>
                </div>
              </div>
            </div>
            <div className="demand-cycle">
              <div className={progress > 0.15 ? 'active' : ''}>
                <span>01</span>
                <FileCheck2 size={18} />
                <strong>A clear buyer brief</strong>
              </div>
              <ArrowRight size={18} />
              <div className={progress > 0.45 ? 'active' : ''}>
                <span>02</span>
                <Check size={18} />
                <strong>An accepted contribution</strong>
              </div>
              <ArrowRight size={18} />
              <div className={progress > 0.72 ? 'active' : ''}>
                <span>03</span>
                <Wallet size={18} />
                <strong>Defined rights. LIVD payment.</strong>
              </div>
            </div>
            <p className="demand-board-note">
              Buyers pay for relevant, usable contributions. Uploading alone does not earn a reward.
              These briefs are local examples, not live offers.
            </p>
          </div>
        )}
      </Scene>
      {evidence && (
        <Modal
          title="Real needs behind the examples"
          onClose={() => setEvidence(false)}
          wide
          className="evidence-modal"
        >
          <p className="evidence-intro">
            These public projects show that the data categories are useful. They are not Experloom
            customers, partners, or commitments to buy. Prices on this site are illustrative.
          </p>
          <div className="evidence-list">
            {demandEvidence.map((source, i) => (
              <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
                <span>0{i + 1}</span>
                <div>
                  <small>{source.label}</small>
                  <h3>{source.name}</h3>
                  <p>{source.text}</p>
                </div>
                <ExternalLink size={20} />
              </a>
            ))}
          </div>
          <p className="evidence-end">
            The launch strategy: secure a specific collection brief, agree quality and usage terms,
            then invite people who can fulfill it.
          </p>
        </Modal>
      )}
    </>
  )
}
