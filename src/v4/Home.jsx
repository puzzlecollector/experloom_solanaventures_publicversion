import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ArrowDown,
  ArrowRight,
  Check,
  Play,
  Fingerprint,
  FileText,
  FileVideo,
  Braces,
  ShieldCheck,
  Wallet,
  LockKeyhole,
  Cpu,
  Network,
  Plus,
  X,
  List,
  MoveUpRight,
  AudioLines,
  Database,
  Globe2,
  Layers3,
  CheckCheck,
  Users,
} from 'lucide-react'
import {
  Scene,
  Film,
  FilmSources,
  IndexLabel,
  Reveal,
  KnowledgeRow,
  HashArt,
  range,
  mix,
  ChapterRail,
} from '../story'
import { Accordion, Modal, Logo } from '../components'
import { useStore } from '../store'
import { Settlement } from '../pages/Home'
import { SoundInvitation, useSound, SceneChime } from './Sound'
import { CaseStudy } from './ExperienceStories'
import { cases, filmChapters } from './demand'
import DemandBoard from './DemandBoard'

export function CinemaPlayer({ onClose }) {
  const [time, setTime] = useState(0)
  const video = useRef(null)
  const lastTime = useRef(0)
  const [compact, setCompact] = useState(() => matchMedia('(max-width: 760px)').matches)
  useEffect(() => {
    const media = matchMedia('(max-width: 760px)')
    const change = () => setCompact(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])
  const movie = `v4-manifesto${compact ? '-mobile' : ''}`
  const { enabled, toggle } = useSound()
  const chapter =
    filmChapters.find((item) => time >= item.start && time < item.end) || filmChapters[7]
  return (
    <Modal
      title="The human source. An Experloom film."
      onClose={onClose}
      className="cinema-player-modal"
      wide
    >
      <div className="cinema-player-screen">
        <video
          key={movie}
          ref={video}
          controls
          autoPlay
          muted
          playsInline
          poster={`/media/story/${movie}.webp`}
          onTimeUpdate={(event) => {
            lastTime.current = event.currentTarget.currentTime
            setTime(lastTime.current)
          }}
          onLoadedMetadata={(event) => {
            event.currentTarget.currentTime = lastTime.current
          }}
          aria-label="Experloom: the human source, 36-second film"
        >
          <FilmSources asset={movie} />
        </video>
        <div className="cinema-player-caption" key={chapter.start}>
          <span>{chapter.label}</span>
          <h3>{chapter.title}</h3>
          <p>{chapter.text}</p>
        </div>
        <span className="player-wordmark">
          experloom<span>.</span>
        </span>
      </div>
      <div className="film-chapters" aria-label="Film chapters">
        {filmChapters.map((item, index) => (
          <button
            key={item.start}
            className={chapter.start === item.start ? 'active' : ''}
            onClick={() => {
              if (video.current) {
                video.current.currentTime = item.start
                setTime(item.start)
                video.current.play().catch(() => {})
              }
            }}
            aria-label={`Play chapter ${index + 1}: ${item.label}`}
          >
            <span>{String(index + 1).padStart(2, '0')}</span>
            <i />
          </button>
        ))}
      </div>
      <div className="cinema-player-footer">
        <p>Real human possibilities. Illustrative use cases.</p>
        <button onClick={toggle} data-sound="off">
          <AudioLines size={18} />
          {enabled ? 'Sound on — mute' : 'Enable the original score'}
        </button>
      </div>
    </Modal>
  )
}

function CinemaHero() {
  const [watch, setWatch] = useState(false)
  return (
    <>
      <Scene
        id="beginning"
        name="You lived it. AI needs it."
        className="cinema-section cinema-hero"
        travel={245}
        startAtTop
      >
        {({ progress }) => (
          <>
            <div
              className="cinema-hero-film"
              style={{ transform: `scale(${mix(1, 1.07, progress)})` }}
            >
              <Film name="v4-manifesto" progress={progress} auto position="62% center" />
            </div>
            <div className="cinema-hero-wash" />
            <div className="cinema-grain" />
            <div className="hero-orbit-mark" style={{ transform: `rotate(${progress * 90}deg)` }}>
              <span />
              <span />
              <span />
              <span />
            </div>
            <div
              className="cinema-hero-copy"
              style={{
                opacity: 1 - range(progress, 0.56, 0.84),
                transform: `translateY(${-progress * 55}px)`,
              }}
            >
              <IndexLabel number="↗" light>
                THE HUMAN INTELLIGENCE EXCHANGE
              </IndexLabel>
              <h1>
                You lived it.
                <br />
                <span>AI needs it.</span>
              </h1>
              <p>
                Your drive. Your voice. Your knowledge. Your experience.
                <br />
                <strong>Choose your rights. Get paid when AI teams buy.</strong>
              </p>
              <div className="cinema-hero-actions">
                <Link className="cinema-button" to="/requests#request-board">
                  Find your first brief
                  <ArrowUpRight size={21} />
                </Link>
                <Link className="cinema-text-link" to="/explore#knowledge-market">
                  Explore human data
                  <ArrowUpRight size={19} />
                </Link>
              </div>
              <SoundInvitation />
            </div>
            <div
              className="hero-second-message"
              style={{
                opacity: range(progress, 0.6, 0.82),
                transform: `translateY(${mix(70, 0, range(progress, 0.6, 0.9))}px)`,
              }}
              aria-hidden={progress < 0.6}
              inert={progress < 0.6 ? true : undefined}
            >
              <span>AI LEARNED FROM US.</span>
              <h2>
                It’s time the value
                <br />
                came <em>back to us.</em>
              </h2>
              <p>
                Human-origin knowledge. Shared ownership records.
                <br />
                LIVD payments that return value to the source.
              </p>
            </div>
            <div className="hero-source-widget">
              <div>
                <Fingerprint size={25} />
                <span>
                  ORIGINAL SOURCE<strong>Human. Always.</strong>
                </span>
                <i />
              </div>
              <ul>
                <li>
                  Knowledge
                  <Check size={13} />
                </li>
                <li>
                  Physical skill
                  <Check size={13} />
                </li>
                <li>
                  Lived perspective
                  <Check size={13} />
                </li>
              </ul>
              <span className="source-widget-footer">
                YOUR EXPERIENCE HAS VALUE <ArrowUpRight size={15} />
              </span>
            </div>
            <div className="cinema-hero-bottom">
              <a href="#why-experloom">
                <span className="scroll-stem" />
                Follow the human story
                <ArrowDown size={16} />
              </a>
              <button onClick={() => setWatch(true)}>
                <span className="play-ring">
                  <Play size={15} fill="currentColor" />
                </span>
                Watch the story <small>00:36</small>
              </button>
              <span className="hero-network-label">
                <i />
                SOLANA DEVNET · LIVD / SPL TOKEN
              </span>
            </div>
          </>
        )}
      </Scene>
      {watch && <CinemaPlayer onClose={() => setWatch(false)} />}
    </>
  )
}

function ValueGap() {
  const [choice, setChoice] = useState(null)
  return (
    <Scene
      id="why-experloom"
      name="Let the value return to its source"
      className="cinema-section value-gap-scene"
      travel={280}
    >
      {({ progress }) => {
        const shared = choice ?? progress > 0.45
        return (
          <div className={`cinema-scene-inner value-gap-inner ${shared ? 'value-returned' : ''}`}>
            <SceneChime stage={shared ? 1 : 0} progress={progress} />
            <div className="cinema-topline">
              <IndexLabel number="01">WHY EXPERLOOM EXISTS</IndexLabel>
              <span>KNOWLEDGE IS HUMAN. VALUE SHOULD BE, TOO.</span>
            </div>
            <div className="value-gap-heading">
              <h2>
                We create the intelligence.
                <br />
                <em>Let’s share in its value.</em>
              </h2>
              <div className="value-mode" role="group" aria-label="Choose the value flow">
                <button className={!shared ? 'active' : ''} onClick={() => setChoice(false)}>
                  The missing connection
                </button>
                <button className={shared ? 'active' : ''} onClick={() => setChoice(true)}>
                  With Experloom
                  <ArrowUpRight size={17} />
                </button>
              </div>
            </div>
            <div className="value-stage">
              <div className="value-people">
                {[
                  ['v4-value-knowledge', 'The person who solved it.'],
                  ['v4-value-skill', 'The person who can do it.'],
                  ['v4-value-perspective', 'The person who lived it.'],
                ].map(([film, label]) => (
                  <div className="value-person" key={film}>
                    <Film name={film} progress={progress} />
                    <span>{label}</span>
                    <Fingerprint size={18} />
                  </div>
                ))}
              </div>
              <div className="value-connection">
                <div className="knowledge-trail">
                  <span>KNOWLEDGE →</span>
                  <i />
                  <ArrowRight size={25} />
                </div>
                <div className="shared-node">
                  <Network size={35} />
                  <strong>
                    {shared ? 'Shared terms.\nShared records.' : 'Where does\nthe value go?'}
                  </strong>
                </div>
                <div className="payment-trail">
                  <ArrowRight size={25} />
                  <i />
                  <span>{shared ? '← LIVD PAYMENT' : 'A MISSING RETURN PATH'}</span>
                </div>
              </div>
              <div className="value-ai">
                <Cpu size={46} strokeWidth={1} />
                <span>THE AI BUILDER</span>
                <h3>
                  Better tools.
                  <br />
                  Better models.
                  <br />
                  New possibilities.
                </h3>
                <div>
                  <span>{shared ? 'THE HUMAN SOURCE' : 'THE HUMAN CONTRIBUTION'}</span>
                  <strong>{shared ? 'Attributed. Rewarded.' : 'Too often, left behind.'}</strong>
                </div>
              </div>
            </div>
            <div className="value-gap-statement" aria-live="polite">
              <span>
                {shared ? 'THE RELATIONSHIP BECOMES DIRECT' : 'THERE IS A BETTER RELATIONSHIP'}
              </span>
              <p>
                {shared
                  ? 'People offer the knowledge. Buyers choose the rights. A verified Solana payment connects the exchange.'
                  : 'A useful insight should come with its human source, clear rights, and a way to pay the person behind it.'}
              </p>
            </div>
          </div>
        )
      }}
    </Scene>
  )
}

export function CaseNavigator({ standalone = false }) {
  return (
    <section className="case-navigator" id="use-cases">
      <Reveal>
        <div className="cinema-topline">
          <IndexLabel number="02">A WORLD OF HUMAN EXPERIENCE</IndexLabel>
          <span>FOUR EVERYDAY WAYS IN</span>
        </div>
        <div className="case-navigator-heading">
          <h2>
            What only
            <br />
            <em>living can teach.</em>
          </h2>
          <p>
            The road you drive. The task you know.
            <br />
            The voice and point of view that are yours.
            <br />
            <strong>There’s a human behind each one.</strong>
          </p>
        </div>
      </Reveal>
      <div className="case-navigator-strip">
        {cases.map((item) => (
          <a
            key={item.id}
            className="case-entry"
            href={`#${item.id}`}
            style={{ '--case-accent': item.accent }}
          >
            <div>
              <Film name={item.teaserFilm} />
              <span>
                {item.number}
                <ArrowUpRight size={20} />
              </span>
            </div>
            <span>{item.category}</span>
            <h3>{item.short}</h3>
            <i />
          </a>
        ))}
      </div>
      {!standalone && (
        <div className="case-navigator-footer">
          <span>Scroll through the stories. Or choose your own starting point.</span>
          <Link to="/use-cases">
            Explore all use cases
            <ArrowUpRight size={18} />
          </Link>
        </div>
      )}
    </section>
  )
}

function AssetJourney() {
  const [rights, setRights] = useState('ownership')
  return (
    <Scene
      id="how-it-works"
      name="From an experience to an owned asset"
      className="cinema-section asset-journey"
      travel={300}
    >
      {({ progress, seek }) => {
        const stage = Math.min(3, Math.floor(progress * 4))
        return (
          <div className="cinema-scene-inner">
            <SceneChime stage={stage} progress={progress} />
            <div className="cinema-topline">
              <IndexLabel number="08" light>
                YOUR EXPERIENCE. YOUR ASSET.
              </IndexLabel>
              <Link to="/protocol">
                Inside the protocol
                <ArrowUpRight size={17} />
              </Link>
            </div>
            <div className="asset-journey-heading">
              <h2>
                A human moment.
                <br />
                <em>A transferable asset.</em>
              </h2>
              <p>
                Capture what happened. Add the context.
                <br />
                Choose the rights someone can acquire.
              </p>
            </div>
            <div className={`asset-journey-stage asset-journey-step-${stage}`}>
              <div className="journey-source">
                <span>01 / YOUR CONTRIBUTION</span>
                <div className="journey-file">
                  <FileVideo size={23} />
                  <div>
                    <strong>your_drive.mp4</strong>
                    <small>What happened. What you did.</small>
                  </div>
                  <Check size={16} />
                </div>
                <div className="journey-file">
                  <FileText size={23} />
                  <div>
                    <strong>road_conditions.json</strong>
                    <small>What changed. What you learned.</small>
                  </div>
                  <Check size={16} />
                </div>
                <div className="journey-file">
                  <ShieldCheck size={23} />
                  <div>
                    <strong>your_terms</strong>
                    <small>The rights you choose to offer.</small>
                  </div>
                  <Check size={16} />
                </div>
                <p>
                  Text, video, audio, images, action traces.
                  <br />
                  The useful context stays with the contribution.
                </p>
              </div>
              <div className="journey-asset">
                <div className="journey-asset-film">
                  <Film name="v4-asset" progress={progress} />
                  <span>
                    <Fingerprint size={17} />
                    HUMAN-ORIGIN KNOWLEDGE
                  </span>
                </div>
                <div className="journey-asset-copy">
                  <span>EXPERLOOM / KNOWLEDGE ASSET</span>
                  <h3>
                    A road the model
                    <br />
                    needs to see.
                  </h3>
                  <dl>
                    <div>
                      <dt>Original source</dt>
                      <dd>
                        You
                        <Check size={14} />
                      </dd>
                    </div>
                    <div>
                      <dt>Content</dt>
                      <dd>Encrypted on IPFS</dd>
                    </div>
                    <div>
                      <dt>Ownership</dt>
                      <dd>
                        {stage > 2 && rights === 'ownership'
                          ? 'Transferred to buyer'
                          : 'Your record'}
                      </dd>
                    </div>
                  </dl>
                </div>
                <div className="journey-seal">
                  <HashArt value="experloom-human-source-v2" />
                  <span>
                    SOURCE ATTACHED.
                    <br />
                    RIGHTS DEFINED.
                  </span>
                  <ArrowUpRight size={23} />
                </div>
              </div>
              <div className="journey-rights">
                <span>02 / THE RIGHTS YOU OFFER</span>
                <div className="rights-toggle" role="group" aria-label="Choose the asset rights">
                  <button
                    onClick={() => setRights('ownership')}
                    className={rights === 'ownership' ? 'active' : ''}
                  >
                    Ownership transfer
                    <ArrowUpRight size={19} />
                  </button>
                  <button
                    onClick={() => setRights('access')}
                    className={rights === 'access' ? 'active' : ''}
                  >
                    Defined access license
                    <ArrowUpRight size={19} />
                  </button>
                </div>
                <p aria-live="polite">
                  {rights === 'ownership'
                    ? 'The buyer acquires the defined asset rights. The ownership registry changes. Your original source stays attached.'
                    : 'You keep the ownership record. The buyer receives permission to use the contribution within the agreed scope.'}
                </p>
                <div className="journey-chain-state">
                  <i />
                  <span>
                    {stage > 2 ? 'READY FOR A LIVD PURCHASE' : 'CLEAR TERMS BEFORE ANY EXCHANGE'}
                  </span>
                </div>
                <Link className="cinema-text-link" to="/contribute">
                  Create your first asset
                  <Plus size={20} />
                </Link>
              </div>
            </div>
            <div className="journey-bottom">
              <ChapterRail
                labels={['Capture', 'Add context', 'Choose rights', 'Record the asset']}
                progress={progress}
                onJump={seek}
              />
              <span>ILLUSTRATIVE PROTOCOL FLOW / LOCAL PREVIEW</span>
            </div>
          </div>
        )
      }}
    </Scene>
  )
}

const modelModes = {
  knowledge: {
    label: 'Expert knowledge',
    input: 'A familiar solution misses a new situation.',
    state: 'An expert notices the overlooked constraint.',
    action: 'Apply the lesson with its conditions attached.',
    outcome: 'The next attempt starts with more knowledge.',
  },
  person: {
    label: 'Human perspective',
    input: 'A room is full of conversation.',
    state: 'One person seeks calm. Another seeks connection.',
    action: 'Make a different choice for each context.',
    outcome: 'The result changes expectations for next time.',
  },
  skill: {
    label: 'Physical skill',
    input: 'An object begins to slip.',
    state: 'Experience suggests support, not extra force.',
    action: 'Change the angle. Support the underside.',
    outcome: 'The recovery becomes part of the next attempt.',
  },
}

function ModelHorizon() {
  const [mode, setMode] = useState('person')
  const example = modelModes[mode]
  return (
    <Scene
      id="experience-horizon"
      name="The Experience Model"
      className="cinema-section model-horizon"
      travel={300}
    >
      {({ progress }) => (
        <div className="cinema-scene-inner">
          <div className="model-horizon-film">
            <Film
              name={
                mode === 'skill'
                  ? 'v4-model-skill'
                  : mode === 'knowledge'
                    ? 'v4-model-knowledge'
                    : 'v4-model-person'
              }
              progress={progress}
            />
            <div />
          </div>
          <div className="cinema-topline">
            <IndexLabel number="10" light>
              THE EXPERIENCE MODEL
            </IndexLabel>
            <span>A RESEARCH DIRECTION</span>
          </div>
          <div className="model-horizon-heading">
            <h2>
              What happened.
              <br />
              <em>What it changed.</em>
            </h2>
            <p>
              Experiences connect a situation, a person, an action, and an outcome.
              <br />
              <strong>Knowledge changes the next action. The next action changes the world.</strong>
            </p>
          </div>
          <div className="model-mode-switch" role="group" aria-label="Experience Model example">
            {Object.entries(modelModes).map(([key, value]) => (
              <button
                key={key}
                className={mode === key ? 'active' : ''}
                onClick={() => setMode(key)}
              >
                {value.label}
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>
          <div className="model-horizon-loop" aria-live="polite">
            {[
              ['SITUATION', example.input],
              ['PERSON + HISTORY', example.state],
              ['ACTION', example.action],
              ['OUTCOME + LEARNING', example.outcome],
            ].map(([label, text], index) => (
              <div
                key={label}
                className={Math.min(3, Math.floor(progress * 4)) === index ? 'active' : ''}
              >
                <span>
                  {String(index + 1).padStart(2, '0')}
                  <i />
                </span>
                <small>{label}</small>
                <h3>{text}</h3>
                <ArrowRight size={22} />
              </div>
            ))}
          </div>
          <div className="model-return">
            <span>↻</span>
            <p>Every outcome becomes context for what comes next.</p>
            <Link to="/experience-model#lab">
              Try the Experience Model illustration
              <ArrowUpRight size={20} />
            </Link>
          </div>
          <p className="model-horizon-note">
            The ambition is an AI that learns from human experience. This preview illustrates the
            idea; it does not demonstrate a trained model or machine feelings.
          </p>
        </div>
      )}
    </Scene>
  )
}

function SharedFoundation() {
  const [active, setActive] = useState(0)
  const rows = [
    [
      Fingerprint,
      'A human source.',
      'A contribution keeps its original source and context. Buyers can inspect who supplied it and the rights being offered.',
    ],
    [
      Network,
      'Ownership beyond one platform.',
      'Payments and agreement commitments can be checked on Solana. This release uses a backend registry; a shared decentralized registry is the next step.',
    ],
    [
      Wallet,
      'Value that finds its way back.',
      'LIVD is the Solana devnet payment token. A signed payment connects each purchase to its agreed rights and creator payout.',
    ],
  ]
  return (
    <section className="shared-foundation">
      <Reveal>
        <IndexLabel number="11">BUILT FOR A SHARED FUTURE</IndexLabel>
        <h2>
          Human intelligence.
          <br />
          <em>Common ground.</em>
        </h2>
      </Reveal>
      <div className="foundation-list">
        {rows.map(([Icon, title, description], index) => (
          <div key={title} className={active === index ? 'active' : ''}>
            <button onClick={() => setActive(index)} aria-expanded={active === index}>
              <span>0{index + 1}</span>
              <Icon size={30} strokeWidth={1.2} />
              <h3>{title}</h3>
              <Plus size={23} />
            </button>
            {active === index && <p>{description}</p>}
          </div>
        ))}
      </div>
      <div className="foundation-bottom">
        <span>
          SPL Token PAYMENT <i /> SHARED OWNERSHIP REGISTRY <i /> IPFS CONTENT
        </span>
        <Link className="cinema-text-link" to="/protocol">
          See how the pieces connect
          <ArrowUpRight size={19} />
        </Link>
      </div>
    </section>
  )
}

function ExchangePreview() {
  const { experiences } = useStore()
  const assets = ['road-009', 'task-010', 'voice-011']
  const items = assets.map((id) => experiences.find((item) => item.id === id)).filter(Boolean)
  return (
    <section className="cinema-exchange" id="enter-the-exchange">
      <Reveal>
        <IndexLabel number="12">FROM POSSIBILITY TO PARTICIPATION</IndexLabel>
        <div className="cinema-exchange-heading">
          <h2>
            Something you know.
            <br />
            <em>Something they need.</em>
          </h2>
          <Link className="cinema-button" to="/explore">
            Enter the exchange
            <ArrowUpRight size={22} />
          </Link>
        </div>
      </Reveal>
      <div className="cinema-exchange-label">
        <span>HUMAN KNOWLEDGE</span>
        <span>ILLUSTRATIVE ASSETS / DEMO LIVD</span>
      </div>
      {items.map((item, index) => (
        <KnowledgeRow key={item.id} item={item} index={index} />
      ))}
      <div className="cinema-exchange-footer">
        <p>Start with a contribution. Or tell the community what you need.</p>
        <Link to="/requests">
          Explore open requests
          <ArrowUpRight size={19} />
        </Link>
      </div>
    </section>
  )
}

const faqs = [
  [
    'Do I need to be an expert?',
    'No. A professional insight can be useful, but so can learning a new tool, showing a physical skill, testing a product, or describing why an experience felt different to you. Useful contributions have context, permission, and a clear connection between what happened and what changed.',
  ],
  [
    'What does the buyer actually receive?',
    'The buyer receives the rights defined by the purchase and access to the contribution. An ownership purchase updates the asset’s ownership record; an access license grants a specific use while the creator keeps that record. Original source attribution stays attached. A token alone does not convey unspecified intellectual-property rights.',
  ],
  [
    'Why would an AI company buy this?',
    'A driving team may need wet-road scenes. A robotics team may need household task demonstrations. A speech team may need natural voices in a specific language. Buyers define a gap and pay for accepted contributions that fill it. These are example use cases, not existing partnerships or guaranteed sales.',
  ],
  [
    'Where do LIVD, SPL Token, and IPFS fit?',
    'Lived (LIVD) is a fungible SPL token on Solana devnet. Buyers sign test-token payments. Encrypted files are pinned to IPFS, and the backend grants access after finality. Task escrow and rights records are backend-managed in this release.',
  ],
  [
    'Is the Experience Model already trained?',
    'The site shows a research direction and interactive illustrations. It does not claim that the examples are learned predictions, that the AI has feelings, or that a new architecture has been validated here. The platform’s proposed experience data could support many models and research approaches.',
  ],
]

function Finale() {
  return (
    <Scene
      id="your-next-chapter"
      name="You are the human source"
      className="cinema-section cinema-finale"
      travel={210}
    >
      {({ progress }) => (
        <>
          <Film name="v4-future" progress={progress} auto />
          <div className="cinema-finale-wash" />
          <div className="cinema-finale-copy">
            <IndexLabel number="↗" light>
              THE NEXT CHAPTER BELONGS TO ALL OF US
            </IndexLabel>
            <h2>
              Intelligence grows.
              <br />
              <span>
                So should
                <br />
                your share.
              </span>
            </h2>
            <p>
              The future of AI has a human source.
              <br />
              It could be you.
            </p>
            <div>
              <Link className="cinema-button" to="/contribute">
                Create your first contribution
                <Plus size={21} />
              </Link>
              <Link className="cinema-text-link" to="/explore">
                Build with human experience
                <ArrowUpRight size={20} />
              </Link>
            </div>
          </div>
          <div className="cinema-finale-bottom">
            <Logo />
            <span>LIVED EXPERIENCE. REAL VALUE.</span>
            <a href="#beginning">
              Back to the beginning
              <ArrowUpRight size={18} />
            </a>
          </div>
        </>
      )}
    </Scene>
  )
}

const tour = [
  ['beginning', 'The human source'],
  ['why-experloom', 'Why Experloom exists'],
  ['buyer-demand', 'What AI teams need'],
  ...cases.map((item) => [item.id, item.short]),
  ['how-it-works', 'Your knowledge, your asset'],
  ['the-exchange', 'Follow the LIVD payment'],
  ['experience-horizon', 'The Experience Model'],
  ['enter-the-exchange', 'Enter the exchange'],
  ['your-next-chapter', 'Your next chapter'],
]

function StoryGuide() {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState(0)
  const [progress, setProgress] = useState(0)
  const element = useRef(null)
  useEffect(() => {
    let raf = 0
    const update = () => {
      let index = 0
      tour.forEach(([id], i) => {
        const node = document.getElementById(id)
        if (node && node.getBoundingClientRect().top < innerHeight * 0.45) index = i
      })
      setCurrent(index)
      setProgress(
        Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)),
      )
      raf = 0
    }
    const scroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('resize', scroll)
    update()
    return () => {
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('resize', scroll)
      cancelAnimationFrame(raf)
    }
  }, [])
  useEffect(() => {
    if (!open) return
    const dismiss = (event) => {
      if (
        event.key === 'Escape' ||
        (event.type === 'pointerdown' && !element.current?.contains(event.target))
      )
        setOpen(false)
    }
    document.addEventListener('keydown', dismiss)
    document.addEventListener('pointerdown', dismiss)
    return () => {
      document.removeEventListener('keydown', dismiss)
      document.removeEventListener('pointerdown', dismiss)
    }
  }, [open])
  return (
    <aside className="story-guide" ref={element} aria-label="Story navigation">
      {open && (
        <nav className="story-guide-panel" aria-label="Jump to a chapter">
          <div>
            <strong>Choose your chapter.</strong>
            <button onClick={() => setOpen(false)} aria-label="Close chapters">
              <X size={18} />
            </button>
          </div>
          {tour.map(([id, label], index) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={() => setOpen(false)}
              className={index === current ? 'active' : ''}
            >
              <span>{String(index + 1).padStart(2, '0')}</span>
              {label}
              <ArrowUpRight size={15} />
            </a>
          ))}
        </nav>
      )}
      <button
        className="story-guide-button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Browse story chapters"
        title={`Chapter ${current + 1}: ${tour[current][1]}`}
      >
        <span className="guide-progress" style={{ '--tour-progress': `${progress * 100}%` }} />
        <List size={17} />
        <span>
          {String(current + 1).padStart(2, '0')} / {tour.length}
        </span>
        <strong>{tour[current][1]}</strong>
        <Plus size={17} />
      </button>
    </aside>
  )
}

export default function HomeV4() {
  return (
    <div className="cinema-home edition-three">
      <CinemaHero />
      <ValueGap />
      <DemandBoard />
      <CaseNavigator />
      {cases.map((item) => (
        <CaseStudy key={item.id} item={item} />
      ))}
      <AssetJourney />
      <Settlement chapterNumber="09" />
      <ModelHorizon />
      <SharedFoundation />
      <ExchangePreview />
      <section className="cinema-faq">
        <div>
          <IndexLabel number="?">A FEW CLEAR ANSWERS</IndexLabel>
          <h2>
            Curious?
            <br />
            <em>Good.</em>
          </h2>
          <p>There’s a lot a human experience can become.</p>
        </div>
        <Accordion items={faqs} />
      </section>
      <Finale />
      <StoryGuide />
    </div>
  )
}
