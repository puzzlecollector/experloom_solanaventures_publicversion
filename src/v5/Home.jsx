import { tr } from '../locale'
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
  MobileChapters,
} from '../story'
import { Accordion, Modal, Logo } from '../components'
import { useStore } from '../store'
import { Settlement } from '../pages/Home'
import { SoundInvitation, useSound, SceneChime } from './Sound'
import { CaseStudy } from './ExperienceStories'
import { cases, filmChapters } from './demand'
import DemandBoard from './DemandBoard'
import { useSeekableVideoSource } from '../media'
import { MarketplacePaths } from '../marketplace/Shared'

export function CinemaPlayer({ onClose }) {
  const [time, setTime] = useState(0)
  const video = useRef(null)
  const lastTime = useRef(0)
  const requestedTime = useRef(null)
  const [compact, setCompact] = useState(() => matchMedia('(max-width: 760px)').matches)
  useEffect(() => {
    const media = matchMedia('(max-width: 760px)')
    const change = () => setCompact(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])
  const movie = `v4-manifesto${compact ? '-mobile' : ''}`
  const bufferedSource = useSeekableVideoSource(video, movie)
  const { enabled, toggle } = useSound()
  const chapter =
    filmChapters.find((item) => time >= item.start && time < item.end) || filmChapters[7]
  return (
    <Modal
      title={tr('The human source. An Experloom film.')}
      onClose={onClose}
      className="cinema-player-modal"
      wide
    >
      <div className="cinema-player-screen">
        <video
          key={bufferedSource?.url || movie}
          ref={video}
          src={bufferedSource?.url}
          data-original-src={bufferedSource?.original}
          controls
          autoPlay
          muted
          playsInline
          poster={`/media/story/${movie}.webp`}
          onTimeUpdate={(event) => {
            const player = event.currentTarget
            if (player.readyState < 2) return
            if (requestedTime.current !== null) {
              if (Math.abs(player.currentTime - requestedTime.current) > 0.5) return
              requestedTime.current = null
            }
            lastTime.current = player.currentTime
            setTime(lastTime.current)
          }}
          onLoadedMetadata={(event) => {
            const restoreTime = requestedTime.current ?? lastTime.current
            // Keep the intended position through a source/orientation change,
            // even if a progressive source cannot yet seek to that chapter.
            requestedTime.current = restoreTime > 0 ? restoreTime : null
            event.currentTarget.currentTime = restoreTime
          }}
          aria-label={tr('Experloom: the human source, 36-second film')}
        >
          {tr(!bufferedSource && <FilmSources asset={movie} />)}
        </video>
        <div className="cinema-player-caption" key={chapter.start}>
          <span>{tr(chapter.label)}</span>
          <h3>{tr(chapter.title)}</h3>
          <p>{tr(chapter.text)}</p>
        </div>
        <span className="player-wordmark">
          {tr('experloom')}
          <span>{tr('.')}</span>
        </span>
      </div>
      <div className="film-chapters" aria-label={tr('Film chapters')}>
        {filmChapters.map((item, index) => (
          <button
            key={item.start}
            className={chapter.start === item.start ? 'active' : ''}
            onClick={() => {
              if (video.current) {
                requestedTime.current = item.start
                lastTime.current = item.start
                video.current.currentTime = item.start
                setTime(item.start)
                video.current.play().catch(() => {})
              }
            }}
            aria-label={tr('Play chapter {0}: {1}', [index + 1, item.label])}
          >
            <span>{tr(String(index + 1).padStart(2, '0'))}</span>
            <i />
          </button>
        ))}
      </div>
      <div className="cinema-player-footer">
        <p>{tr('Real human possibilities. Illustrative use cases.')}</p>
        <button onClick={toggle} data-sound="off">
          <AudioLines size={18} />
          {tr(enabled ? 'Sound on — mute' : 'Enable the original score')}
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
        {({ progress, compact }) => (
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
                opacity: compact ? 1 : 1 - range(progress, 0.56, 0.84),
                transform: compact ? 'none' : `translateY(${-progress * 55}px)`,
              }}
            >
              <IndexLabel number="↗" light>
                {tr('THE HUMAN INTELLIGENCE EXCHANGE')}
              </IndexLabel>
              <h1>
                {tr('You lived it.')}
                <br />
                <span>{tr('AI needs it.')}</span>
              </h1>
              <p>
                {tr('Your drive. Your voice. Your knowledge. Your experience.')}
                <br />
                <strong>{tr('Choose your rights. Get paid when AI teams buy.')}</strong>
              </p>
              <div className="cinema-hero-actions">
                <Link className="cinema-button" to="/requests#request-board">
                  {tr('Find paid tasks')}
                  <ArrowUpRight size={21} />
                </Link>
                <Link className="cinema-text-link" to="/contribute#contribution-studio">
                  {tr('Sell an experience')}
                  <ArrowUpRight size={19} />
                </Link>
              </div>
              <SoundInvitation />
            </div>
            <div
              className="hero-second-message"
              style={{
                opacity: compact ? 1 : range(progress, 0.6, 0.82),
                transform: compact
                  ? 'none'
                  : `translateY(${mix(70, 0, range(progress, 0.6, 0.9))}px)`,
              }}
              aria-hidden={!compact && progress < 0.6}
              inert={!compact && progress < 0.6 ? true : undefined}
            >
              <span>{tr('AI LEARNED FROM US.')}</span>
              <h2>
                {tr('It’s time the value')}
                <br />
                {tr('came ')}
                <em>{tr('back to us.')}</em>
              </h2>
              <p>
                {tr('Human-origin knowledge. Shared ownership records.')}
                <br />
                {tr('SOL & USDC payments that return value to the source.')}
              </p>
            </div>
            <div className="hero-source-widget">
              <div>
                <Fingerprint size={25} />
                <span>
                  {tr('ORIGINAL SOURCE')}
                  <strong>{tr('Human. Always.')}</strong>
                </span>
                <i />
              </div>
              <ul>
                <li>
                  {tr('Knowledge')}
                  <Check size={13} />
                </li>
                <li>
                  {tr('Physical skill')}
                  <Check size={13} />
                </li>
                <li>
                  {tr('Lived perspective')}
                  <Check size={13} />
                </li>
              </ul>
              <span className="source-widget-footer">
                {tr('YOUR EXPERIENCE HAS VALUE ')}
                <ArrowUpRight size={15} />
              </span>
            </div>
            <div className="cinema-hero-bottom">
              <Link className="hero-buyer-entry" to="/companies#company-console">
                <span className="scroll-stem" />
                {tr('For AI teams: buy data or post a paid task')}
                <ArrowUpRight size={16} />
              </Link>
              <button onClick={() => setWatch(true)}>
                <span className="play-ring">
                  <Play size={15} fill="currentColor" />
                </span>
                {tr('Watch the story ')}
                <small>{tr('00:36')}</small>
              </button>
              <span className="hero-network-label">
                <i />
                {tr('SOLANA DEVNET · SOL · USDC · USDT')}
              </span>
            </div>
          </>
        )}
      </Scene>
      {tr(watch && <CinemaPlayer onClose={() => setWatch(false)} />)}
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
              <IndexLabel number="01">{tr('WHY EXPERLOOM EXISTS')}</IndexLabel>
              <span>{tr('KNOWLEDGE IS HUMAN. VALUE SHOULD BE, TOO.')}</span>
            </div>
            <div className="value-gap-heading">
              <h2>
                {tr('We create the intelligence.')}
                <br />
                <em>{tr('Let’s share in its value.')}</em>
              </h2>
              <div className="value-mode" role="group" aria-label={tr('Choose the value flow')}>
                <button className={!shared ? 'active' : ''} onClick={() => setChoice(false)}>
                  {tr('The missing connection')}
                </button>
                <button className={shared ? 'active' : ''} onClick={() => setChoice(true)}>
                  {tr('With Experloom')}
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
                    <span>{tr(label)}</span>
                    <Fingerprint size={18} />
                  </div>
                ))}
              </div>
              <div className="value-connection">
                <div className="knowledge-trail">
                  <span>{tr('KNOWLEDGE →')}</span>
                  <i />
                  <ArrowRight size={25} />
                </div>
                <div className="shared-node">
                  <Network size={35} />
                  <strong>
                    {tr(shared ? 'Shared terms.\nShared records.' : 'Where does\nthe value go?')}
                  </strong>
                </div>
                <div className="payment-trail">
                  <ArrowRight size={25} />
                  <i />
                  <span>{tr(shared ? '← SOL / USDC PAYMENT' : 'A MISSING RETURN PATH')}</span>
                </div>
              </div>
              <div className="value-ai">
                <Cpu size={46} strokeWidth={1} />
                <span>{tr('THE AI BUILDER')}</span>
                <h3>
                  {tr('Better tools.')}
                  <br />
                  {tr('Better models.')}
                  <br />
                  {tr('New possibilities.')}
                </h3>
                <div>
                  <span>{tr(shared ? 'THE HUMAN SOURCE' : 'THE HUMAN CONTRIBUTION')}</span>
                  <strong>
                    {tr(shared ? 'Attributed. Rewarded.' : 'Too often, left behind.')}
                  </strong>
                </div>
              </div>
            </div>
            <div className="value-gap-statement" aria-live="polite">
              <span>
                {tr(shared ? 'THE RELATIONSHIP BECOMES DIRECT' : 'THERE IS A BETTER RELATIONSHIP')}
              </span>
              <p>
                {tr(
                  shared
                    ? 'People offer the knowledge. Buyers choose the rights. A verified Solana payment connects the exchange.'
                    : 'A useful insight should come with its human source, clear rights, and a way to pay the person behind it.',
                )}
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
          <IndexLabel number="02">{tr('A WORLD OF HUMAN EXPERIENCE')}</IndexLabel>
          <span>{tr('FOUR EVERYDAY WAYS IN')}</span>
        </div>
        <div className="case-navigator-heading">
          <h2>
            {tr('What only')}
            <br />
            <em>{tr('living can teach.')}</em>
          </h2>
          <p>
            {tr('The road you drive. The task you know.')}
            <br />
            {tr('The voice and point of view that are yours.')}
            <br />
            <strong>{tr('There’s a human behind each one.')}</strong>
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
                {tr(item.number)}
                <ArrowUpRight size={20} />
              </span>
            </div>
            <span>{tr(item.category)}</span>
            <h3>{tr(item.short)}</h3>
            <i />
          </a>
        ))}
      </div>
      {tr(
        !standalone && (
          <div className="case-navigator-footer">
            <span>{tr('Scroll through the stories. Or choose your own starting point.')}</span>
            <Link to="/use-cases">
              {tr('Explore all use cases')}
              <ArrowUpRight size={18} />
            </Link>
          </div>
        ),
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
      {({ progress, seek, manual, resume }) => {
        const stage = Math.min(3, Math.floor(progress * 4))
        return (
          <div className="cinema-scene-inner">
            <SceneChime stage={stage} progress={progress} />
            <div className="cinema-topline">
              <IndexLabel number="08" light>
                {tr('YOUR EXPERIENCE. YOUR ASSET.')}
              </IndexLabel>
              <Link to="/protocol">
                {tr('Inside the protocol')}
                <ArrowUpRight size={17} />
              </Link>
            </div>
            <div className="asset-journey-heading">
              <h2>
                {tr('A human moment.')}
                <br />
                <em>{tr('A transferable asset.')}</em>
              </h2>
              <p>
                {tr('Capture what happened. Add the context.')}
                <br />
                {tr('Choose the rights someone can acquire.')}
              </p>
            </div>
            <MobileChapters
              labels={['Capture', 'Context', 'Rights', 'Record']}
              descriptions={[
                'Start with your own recording, writing, or demonstration.',
                'Keep what happened, what you did, and what you learned together.',
                'Choose an ownership sale or a license with defined permissions.',
                rights === 'ownership'
                  ? 'The example purchase changes the owner. Your human-source attribution stays.'
                  : 'You keep the ownership record. The buyer gets only the agreed access.',
              ]}
              progress={progress}
              seek={seek}
              manual={manual}
              resume={resume}
              label="Build a knowledge asset"
            />
            <div className={`asset-journey-stage asset-journey-step-${stage}`}>
              <div className="journey-source">
                <span>{tr('01 / YOUR CONTRIBUTION')}</span>
                <div className="journey-file">
                  <FileVideo size={23} />
                  <div>
                    <strong>{tr('your_drive.mp4')}</strong>
                    <small>{tr('What happened. What you did.')}</small>
                  </div>
                  <Check size={16} />
                </div>
                <div className="journey-file">
                  <FileText size={23} />
                  <div>
                    <strong>{tr('road_conditions.json')}</strong>
                    <small>{tr('What changed. What you learned.')}</small>
                  </div>
                  <Check size={16} />
                </div>
                <div className="journey-file">
                  <ShieldCheck size={23} />
                  <div>
                    <strong>{tr('your_terms')}</strong>
                    <small>{tr('The rights you choose to offer.')}</small>
                  </div>
                  <Check size={16} />
                </div>
                <p>
                  {tr('Text, video, audio, images, action traces.')}
                  <br />
                  {tr('The useful context stays with the contribution.')}
                </p>
              </div>
              <div className="journey-asset">
                <div className="journey-asset-film">
                  <Film name="v4-asset" progress={progress} />
                  <span>
                    <Fingerprint size={17} />
                    {tr('HUMAN-ORIGIN KNOWLEDGE')}
                  </span>
                </div>
                <div className="journey-asset-copy">
                  <span>{tr('EXPERLOOM / KNOWLEDGE ASSET')}</span>
                  <h3>
                    {tr('A road the model')}
                    <br />
                    {tr('needs to see.')}
                  </h3>
                  <dl>
                    <div>
                      <dt>{tr('Original source')}</dt>
                      <dd>
                        {tr('You')}
                        <Check size={14} />
                      </dd>
                    </div>
                    <div>
                      <dt>{tr('Content')}</dt>
                      <dd>{tr('Encrypted on IPFS')}</dd>
                    </div>
                    <div>
                      <dt>{tr('Ownership')}</dt>
                      <dd>
                        {tr(
                          stage > 2 && rights === 'ownership'
                            ? 'Transferred to buyer'
                            : 'Your record',
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
                <div className="journey-seal">
                  <HashArt value="experloom-human-source-v2" />
                  <span>
                    {tr('SOURCE ATTACHED.')}
                    <br />
                    {tr('RIGHTS DEFINED.')}
                  </span>
                  <ArrowUpRight size={23} />
                </div>
              </div>
              <div className="journey-rights">
                <span>{tr('02 / THE RIGHTS YOU OFFER')}</span>
                <div
                  className="rights-toggle"
                  role="group"
                  aria-label={tr('Choose the asset rights')}
                >
                  <button
                    onClick={() => setRights('ownership')}
                    className={rights === 'ownership' ? 'active' : ''}
                  >
                    {tr('Ownership transfer')}
                    <ArrowUpRight size={19} />
                  </button>
                  <button
                    onClick={() => setRights('access')}
                    className={rights === 'access' ? 'active' : ''}
                  >
                    {tr('Defined access license')}
                    <ArrowUpRight size={19} />
                  </button>
                </div>
                <p aria-live="polite">
                  {tr(
                    rights === 'ownership'
                      ? 'The buyer acquires the defined asset rights. The ownership registry changes. Your original source stays attached.'
                      : 'You keep the ownership record. The buyer receives permission to use the contribution within the agreed scope.',
                  )}
                </p>
                <div className="journey-chain-state">
                  <i />
                  <span>
                    {tr(stage > 2 ? 'READY FOR A SOL PURCHASE' : 'CLEAR TERMS BEFORE ANY EXCHANGE')}
                  </span>
                </div>
                <Link className="cinema-text-link" to="/contribute">
                  {tr('Create your first asset')}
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
              <span>{tr('ILLUSTRATIVE FLOW / SOLANA DEVNET LIVE')}</span>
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
      {({ progress, seek, manual, resume }) => (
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
              {tr('THE EXPERIENCE MODEL')}
            </IndexLabel>
            <span>{tr('A RESEARCH DIRECTION')}</span>
          </div>
          <div className="model-horizon-heading">
            <h2>
              {tr('What happened.')}
              <br />
              <em>{tr('What it changed.')}</em>
            </h2>
            <p>
              {tr('Experiences connect a situation, a person, an action, and an outcome.')}
              <br />
              <strong>
                {tr('Knowledge changes the next action. The next action changes the world.')}
              </strong>
            </p>
          </div>
          <div
            className="model-mode-switch"
            role="group"
            aria-label={tr('Experience Model example')}
          >
            {Object.entries(modelModes).map(([key, value]) => (
              <button
                key={key}
                className={mode === key ? 'active' : ''}
                onClick={() => setMode(key)}
              >
                {tr(value.label)}
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>
          <MobileChapters
            labels={['Situation', 'History', 'Action', 'Learning']}
            descriptions={[example.input, example.state, example.action, example.outcome]}
            progress={progress}
            seek={seek}
            manual={manual}
            resume={resume}
            label="Experience Model learning steps"
          />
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
                  {tr(String(index + 1).padStart(2, '0'))}
                  <i />
                </span>
                <small>{tr(label)}</small>
                <h3>{tr(text)}</h3>
                <ArrowRight size={22} />
              </div>
            ))}
          </div>
          <div className="model-return">
            <span>{tr('↻')}</span>
            <p>{tr('Every outcome becomes context for what comes next.')}</p>
            <Link to="/experience-model#lab">
              {tr('Try the Experience Model illustration')}
              <ArrowUpRight size={20} />
            </Link>
          </div>
          <p className="model-horizon-note">
            {tr(
              'The ambition is an AI that learns from human experience. This preview illustrates the idea; it does not demonstrate a trained model or machine feelings.',
            )}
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
      'Experiences are paid in SOL; company tasks in USDC, USDT or SOL. The Experloom program ties each payment to its agreed rights and pays the creator directly.',
    ],
  ]
  return (
    <section className="shared-foundation">
      <Reveal>
        <IndexLabel number="11">{tr('BUILT FOR A SHARED FUTURE')}</IndexLabel>
        <h2>
          {tr('Human intelligence.')}
          <br />
          <em>{tr('Common ground.')}</em>
        </h2>
      </Reveal>
      <div className="foundation-list">
        {rows.map(([Icon, title, description], index) => (
          <div key={title} className={active === index ? 'active' : ''}>
            <button onClick={() => setActive(index)} aria-expanded={active === index}>
              <span>
                {tr('0')}
                {tr(index + 1)}
              </span>
              <Icon size={30} strokeWidth={1.2} />
              <h3>{tr(title)}</h3>
              <Plus size={23} />
            </button>
            {tr(active === index && <p>{tr(description)}</p>)}
          </div>
        ))}
      </div>
      <div className="foundation-bottom">
        <span>
          {tr('SPL Token PAYMENT ')}
          <i />
          {tr(' SHARED OWNERSHIP REGISTRY ')}
          <i />
          {tr(' IPFS CONTENT')}
        </span>
        <Link className="cinema-text-link" to="/protocol">
          {tr('See how the pieces connect')}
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
        <IndexLabel number="12">{tr('FROM POSSIBILITY TO PARTICIPATION')}</IndexLabel>
        <div className="cinema-exchange-heading">
          <h2>
            {tr('Something you know.')}
            <br />
            <em>{tr('Something they need.')}</em>
          </h2>
          <Link className="cinema-button" to="/explore">
            {tr('Enter the exchange')}
            <ArrowUpRight size={22} />
          </Link>
        </div>
      </Reveal>
      <div className="cinema-exchange-label">
        <span>{tr('HUMAN KNOWLEDGE')}</span>
        <span>{tr('ILLUSTRATIVE ASSETS / DEVNET')}</span>
      </div>
      {items.map((item, index) => (
        <KnowledgeRow key={item.id} item={item} index={index} />
      ))}
      <div className="cinema-exchange-footer">
        <p>{tr('Start with a contribution. Or tell the community what you need.')}</p>
        <Link to="/requests">
          {tr('Explore open requests')}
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
    'Where do SOL, USDC and IPFS fit?',
    'Experiences are priced in SOL. Company tasks are paid in USDC, USDT or SOL, locked in an on-chain Experloom program vault until each contribution is accepted. Ownership, licenses and creator consent are program accounts. Encrypted files are pinned to IPFS, and access follows the on-chain rights. Experloom pays every network fee. LIVD is coming soon.',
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
              {tr('THE NEXT CHAPTER BELONGS TO ALL OF US')}
            </IndexLabel>
            <h2>
              {tr('Intelligence grows.')}
              <br />
              <span>
                {tr('So should')}
                <br />
                {tr('your share.')}
              </span>
            </h2>
            <p>
              {tr('The future of AI has a human source.')}
              <br />
              {tr('It could be you.')}
            </p>
            <div>
              <Link className="cinema-button" to="/contribute">
                {tr('Create your first contribution')}
                <Plus size={21} />
              </Link>
              <Link className="cinema-text-link" to="/explore">
                {tr('Build with human experience')}
                <ArrowUpRight size={20} />
              </Link>
            </div>
          </div>
          <div className="cinema-finale-bottom">
            <Logo />
            <span>{tr('LIVED EXPERIENCE. REAL VALUE.')}</span>
            <a href="#beginning">
              {tr('Back to the beginning')}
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
  ['two-ways-to-earn', 'Two ways to earn'],
  ['why-experloom', 'Why Experloom exists'],
  ['buyer-demand', 'What AI teams need'],
  ...cases.map((item) => [item.id, item.short]),
  ['how-it-works', 'Your knowledge, your asset'],
  ['the-exchange', 'Follow the payment'],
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
    <aside className="story-guide" ref={element} aria-label={tr('Story navigation')}>
      {tr(
        open && (
          <nav className="story-guide-panel" aria-label={tr('Jump to a chapter')}>
            <div>
              <strong>{tr('Choose your chapter.')}</strong>
              <button onClick={() => setOpen(false)} aria-label={tr('Close chapters')}>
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
                <span>{tr(String(index + 1).padStart(2, '0'))}</span>
                {tr(label)}
                <ArrowUpRight size={15} />
              </a>
            ))}
          </nav>
        ),
      )}
      <button
        className="story-guide-button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={tr('Browse story chapters')}
        title={tr('Chapter {0}: {1}', [current + 1, tour[current][1]])}
      >
        <span className="guide-progress" style={{ '--tour-progress': `${progress * 100}%` }} />
        <List size={17} />
        <span>
          {tr(String(current + 1).padStart(2, '0'))}
          {tr(' / ')}
          {tr(tour.length)}
        </span>
        <strong>{tr(tour[current][1])}</strong>
        <Plus size={17} />
      </button>
    </aside>
  )
}

export default function HomeV5() {
  return (
    <div className="cinema-home edition-three">
      <CinemaHero />
      <MarketplacePaths />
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
          <IndexLabel number="?">{tr('A FEW CLEAR ANSWERS')}</IndexLabel>
          <h2>
            {tr('Curious?')}
            <br />
            <em>{tr('Good.')}</em>
          </h2>
          <p>{tr('There’s a lot a human experience can become.')}</p>
        </div>
        <Accordion items={faqs} />
      </section>
      <Finale />
      <StoryGuide />
    </div>
  )
}
