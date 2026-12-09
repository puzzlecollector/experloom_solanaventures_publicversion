import { tr } from '../locale'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUpRight,
  ArrowRight,
  Check,
  Fingerprint,
  FileCode2,
  Glasses,
  ScanLine,
  ShieldCheck,
  Wallet,
  Cpu,
  Plus,
  Link2,
  Sparkles,
  CheckCheck,
  AudioLines,
  Braces,
} from 'lucide-react'
import {
  Scene,
  Film,
  IndexLabel,
  ChapterRail,
  MobileChapters,
  Reveal,
  KnowledgeRow,
  HashArt,
  range,
  mix,
} from '../story'
import { useStore } from '../store'
import { Accordion } from '../components'

function Hero() {
  return (
    <Scene
      id="beginning"
      name="Human intelligence deserves human ownership"
      className="manifesto-hero"
      travel={165}
    >
      {({ progress }) => (
        <>
          <div className="manifesto-film" style={{ transform: `scale(${mix(1, 1.08, progress)})` }}>
            <Film name="humanity" progress={progress} auto position="63% center" />
          </div>
          <div className="manifesto-shade" />
          <div className="manifesto-cross cross-one">{tr('+')}</div>
          <div className="manifesto-cross cross-two">{tr('+')}</div>
          <div
            className="manifesto-copy"
            style={{
              opacity: 1 - range(progress, 0.75, 1),
              transform: `translateY(${progress * -48}px)`,
            }}
          >
            <IndexLabel number="001" light>
              {tr('THE HUMAN INTELLIGENCE EXCHANGE')}
            </IndexLabel>
            <h1>
              {tr('AI learned')}
              <br />
              {tr('from ')}
              <span className="word-us">{tr('us.')}</span>
              <br />
              <span className="hero-second">
                {tr('It’s time it ')}
                <span>{tr('paid us.')}</span>
              </span>
            </h1>
            <div className="manifesto-intro">
              <p>
                {tr('Own your knowledge. License your experience.')}
                <br />
                <strong>{tr('Get paid on the blockchain when AI teams buy it.')}</strong>
              </p>
              <div className="manifesto-actions">
                <Link className="story-button" to="/contribute">
                  {tr('Turn knowledge into an asset')}
                  <ArrowUpRight size={20} />
                </Link>
                <Link className="story-text-link" to="/explore">
                  {tr('I’m building AI')}
                  <ArrowUpRight size={17} />
                </Link>
              </div>
            </div>
          </div>
          <div className="hero-source-stamp">
            <span className="source-corners" />
            <Fingerprint size={22} />
            <div>
              {tr('HUMAN-ORIGIN INTELLIGENCE')}
              <span>{tr('KNOWLEDGE · SKILLS · LIVED EXPERIENCE')}</span>
            </div>
            <span className="source-signal">
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
          </div>
          <div className="hero-bottom">
            <a href="#the-imbalance">
              <span className="down-disc">
                <ArrowDown size={15} />
              </span>
              {tr('SCROLL TO FOLLOW THE VALUE')}
            </a>
            <span>{tr('YOUR EXPERIENCE → OWNERSHIP RECORD → AI → YOUR WALLET')}</span>
            <span>
              {tr('ETHEREUM COMPATIBLE ')}
              <i />
            </span>
          </div>
        </>
      )}
    </Scene>
  )
}

function Imbalance() {
  return (
    <Scene
      id="the-imbalance"
      name="Why this needs to exist"
      className="imbalance-scene"
      travel={230}
    >
      {({ progress, seek }) => {
        const changed = progress > 0.53
        const returnFlow = range(progress, 0.52, 0.88)
        return (
          <>
            <div className="scene-topline">
              <IndexLabel number="01">{tr('THE REASON WE EXIST')}</IndexLabel>
              <span>{tr('WHO CREATES THE VALUE?')}</span>
            </div>
            <div className="imbalance-title">
              <h2>
                {tr(
                  changed ? (
                    <>
                      {tr('Intelligence is human.')}
                      <br />
                      <span>{tr('Its value should be, too.')}</span>
                    </>
                  ) : (
                    <>
                      {tr('We create the knowledge.')}
                      <br />
                      <span>{tr('Who gets the upside?')}</span>
                    </>
                  ),
                )}
              </h2>
              <p>
                {tr(
                  changed
                    ? 'A direct exchange between the people who know and the teams who need to learn.'
                    : 'People teach, write, build, and solve. AI businesses turn human knowledge into products. Too often, its original creators are outside the deal.',
                )}
              </p>
            </div>
            <div className={`value-system ${changed ? 'value-returned' : ''}`}>
              <div className="value-people">
                <span className="diagram-label">{tr('THE HUMAN SOURCE')}</span>
                {[
                  ['knowledge', 'The developer', 'A fix beyond the docs'],
                  ['human', 'The professional', 'Years of judgment'],
                  ['perspective', 'You, every day', 'A different way of seeing'],
                ].map(([image, title, sub], index) => (
                  <div
                    className="value-person"
                    key={image}
                    style={{
                      transform: `translateX(${mix(index % 2 ? -12 : 12, 0, range(progress, 0, 0.3))}px)`,
                    }}
                  >
                    <img src={`/media/story/${image}.webp`} alt={tr('')} />
                    <span>
                      <strong>{tr(title)}</strong>
                      <small>{tr(sub)}</small>
                    </span>
                    <span className="person-hash">
                      {tr('0')}
                      {tr(index + 1)}
                      {tr('↗')}
                    </span>
                  </div>
                ))}
              </div>
              <div
                className="value-paths"
                aria-label={tr(
                  changed
                    ? 'Knowledge flows to AI; payment returns to the contributor'
                    : 'Knowledge flows to AI without a direct return to the contributor',
                )}
              >
                <svg viewBox="0 0 500 250" preserveAspectRatio="none">
                  <path
                    d="M0 45 C180 45 200 125 500 125 M0 125 H500 M0 205 C180 205 200 125 500 125"
                    className="flow-base"
                  />
                  <path
                    d="M0 45 C180 45 200 125 500 125 M0 125 H500 M0 205 C180 205 200 125 500 125"
                    className="flow-moving"
                  />
                  <path
                    d="M500 155 C220 275 180 275 0 235"
                    className="flow-return"
                    pathLength="1"
                    style={{ strokeDashoffset: 1 - returnFlow }}
                  />
                </svg>
                <span className="flow-knowledge">
                  {tr('KNOWLEDGE / EXPERIENCE')}
                  <ArrowRight size={16} />
                </span>
                <span className="flow-payout" style={{ opacity: returnFlow }}>
                  {tr('LIVD / SPL Token PAYMENT')}
                  <ArrowRight size={16} />
                </span>
                <div
                  className="value-exchange-node"
                  style={{
                    opacity: range(progress, 0.5, 0.63),
                    transform: `translate(-50%, -50%) scale(${mix(0.85, 1, range(progress, 0.5, 0.65))})`,
                  }}
                >
                  <span>{tr('e')}</span>
                  <small>{tr('EXPERLOOM')}</small>
                </div>
              </div>
              <div className="value-ai">
                <span className="diagram-label">{tr('THE AI BUILDER')}</span>
                <div className="ai-monolith">
                  <div className="ai-matrix">
                    {tr(
                      Array.from({ length: 56 }, (_, i) => (
                        <i key={i} style={{ opacity: 0.14 + ((i * 17) % 9) / 10 }} />
                      )),
                    )}
                  </div>
                  <span>{tr('AI')}</span>
                  <small>
                    {tr(changed ? 'LICENSED HUMAN INTELLIGENCE' : 'MODELS. PRODUCTS. VALUE.')}
                  </small>
                </div>
                <div className="value-status">
                  {tr(
                    changed ? (
                      <>
                        <Check size={14} />
                        {tr(' THE CREATOR IS IN THE DEAL')}
                      </>
                    ) : (
                      <>
                        <span className="missing-dot" />
                        {tr(' THE RETURN PATH IS MISSING')}
                      </>
                    ),
                  )}
                </div>
              </div>
            </div>
            <ChapterRail
              labels={['The imbalance', 'A direct relationship']}
              progress={progress}
              onJump={seek}
            />
          </>
        )
      }}
    </Scene>
  )
}

const sources = [
  {
    film: 'knowledge',
    tag: 'SPECIALIZED KNOWLEDGE',
    title: 'The fix no manual has.',
    subtitle: 'A developer resolves an issue in a brand-new API.',
    value: 'Actions · errors · working solution',
    icon: FileCode2,
  },
  {
    film: 'robotics',
    tag: 'PHYSICAL SKILL',
    title: 'The instinct behind the action.',
    subtitle: 'A person teaches a machine when to move, pause, or adapt.',
    value: 'Video · coordinates · outcomes',
    icon: ScanLine,
  },
  {
    film: 'perspective',
    tag: 'EVERYDAY EXPERIENCE',
    title: 'The world, through your eyes.',
    subtitle: 'Real use, unexpected friction, and the context only you can give.',
    value: 'First-person video · voice · perspective',
    icon: Glasses,
  },
]
function LivingKnowledge() {
  return (
    <Scene
      id="living-knowledge"
      name="Why AI needs human experience"
      className="living-scene"
      travel={230}
    >
      {({ progress, seek }) => {
        const active = Math.min(2, Math.floor(progress * 3))
        return (
          <>
            <div className="scene-topline">
              <IndexLabel number="02" light>
                {tr('THE WORLD KEEPS CREATING KNOWLEDGE')}
              </IndexLabel>
              <span>{tr('SO SHOULD THE WAY AI LEARNS.')}</span>
            </div>
            <div className="living-heading">
              <h2>
                {tr('Life doesn’t stop')}
                <br />
                {tr('at a ')}
                <span>{tr('training cutoff.')}</span>
              </h2>
              <p>
                {tr('New tools. New skills. New situations.')}
                <br />
                {tr('The next thing AI needs to learn might be something you learned today.')}
              </p>
            </div>
            <div className="source-film-strip">
              {sources.map((source, index) => (
                <div
                  className={`source-film-panel ${active === index ? 'active' : ''}`}
                  key={source.film}
                >
                  <Film name={source.film} progress={range(progress, index / 3, (index + 1) / 3)} />
                  <div className="source-panel-shade" />
                  <span className="source-panel-index">
                    {tr('0')}
                    {tr(index + 1)}
                    {tr(' / HUMAN INPUT')}
                  </span>
                  <div className="source-panel-copy">
                    <source.icon size={24} strokeWidth={1.3} />
                    <span>{tr(source.tag)}</span>
                    <h3>{tr(source.title)}</h3>
                    <p>{tr(source.subtitle)}</p>
                    <small>{tr(source.value)}</small>
                  </div>
                  <button
                    type="button"
                    className="source-panel-select"
                    onClick={() => seek((index + 0.3) / 3)}
                    aria-label={tr('Show {0}', [source.tag.toLowerCase()])}
                  />
                </div>
              ))}
            </div>
            <div className="living-caption">
              <span>{tr('EXPERTISE IS VALUABLE. SO IS A PERSPECTIVE NO ONE ELSE HAS.')}</span>
              <Link to="/requests">
                {tr('See what AI teams could ask for')}
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </>
        )
      }}
    </Scene>
  )
}

export function AssetCertificate({
  progress = 1,
  title = 'The fix outside the docs.',
  className = '',
}) {
  return (
    <div
      className={`asset-certificate ${className}`}
      style={{ '--certificate-progress': progress }}
    >
      <div className="certificate-top">
        <span>{tr('EXPERLOOM / KNOWLEDGE ASSET')}</span>
        <span>{tr('№ 00412')}</span>
      </div>
      <div className="certificate-film">
        <Film name="v4-certificate" progress={progress} />
        <div className="certificate-film-label">
          <FileCode2 size={15} />
          {tr(' ORIGINAL HUMAN CONTRIBUTION')}
        </div>
        <span className="certificate-brackets">
          {tr('⌜')}
          <span>{tr('⌝')}</span>
        </span>
      </div>
      <div className="certificate-title">
        <span>{tr('SOFTWARE · EXPERIENCE + KNOWLEDGE')}</span>
        <h3>{tr(title)}</h3>
        <p>{tr('Encrypted on IPFS. Ownership recorded on-chain.')}</p>
      </div>
      <div className="certificate-license">
        <Fingerprint size={22} />
        <span>
          {tr('CREATOR-SIGNED SOURCE')}
          <small>{tr('Creator wallet')}</small>
        </span>
        <HashArt seed={9} size={9} />
      </div>
      <div className="certificate-footer">
        <span>{tr('ON-CHAIN OWNERSHIP RECORD')}</span>
        <span>{tr('KNOWLEDGE, MADE TRANSFERABLE ↗')}</span>
      </div>
    </div>
  )
}

function Ownership() {
  return (
    <Scene
      id="how-it-works"
      name="Turn your knowledge into an ownership record"
      className="ownership-scene"
      travel={245}
    >
      {({ progress, seek }) => {
        const stage = Math.min(2, Math.floor(progress * 3))
        return (
          <>
            <div className="scene-topline">
              <IndexLabel number="03">{tr('YOUR KNOWLEDGE, YOUR ASSET')}</IndexLabel>
              <Link to="/protocol">
                {tr('THE PROTOCOL')}
                <ArrowUpRight size={14} />
              </Link>
            </div>
            <div className="ownership-layout">
              <div className="ownership-copy">
                <h2>
                  {tr('You lived it.')}
                  <br />
                  {tr('You learned it.')}
                  <br />
                  <span>{tr('You own your part.')}</span>
                </h2>
                <p>
                  {tr(
                    'Turn a contribution into a digital asset with a recorded source, clear rights, and ownership people can acquire.',
                  )}
                </p>
                <div className="ownership-steps">
                  {[
                    [
                      '01',
                      'Capture the knowledge',
                      'Upload text, video, audio, or structured data. Add the context: what you did, why, and what changed.',
                    ],
                    [
                      '02',
                      'Set the terms',
                      'Choose the rights, LIVD price, and transfer conditions. You decide what changes hands.',
                    ],
                    [
                      '03',
                      'Record it on-chain',
                      'A fingerprint and IPFS content reference anchor the asset. The registry records who owns the knowledge asset and which rights are included.',
                    ],
                  ].map(([n, title, body], i) => (
                    <button
                      type="button"
                      key={n}
                      className={stage === i ? 'active' : ''}
                      onClick={() => seek((i + 0.3) / 3)}
                    >
                      <span>{tr(n)}</span>
                      <div>
                        <strong>{tr(title)}</strong>
                        <p>{tr(body)}</p>
                      </div>
                      <ArrowUpRight size={16} />
                    </button>
                  ))}
                </div>
                <Link className="story-text-link dark-link" to="/contribute">
                  {tr('Create your first knowledge asset')}
                  <ArrowUpRight size={18} />
                </Link>
              </div>
              <div className="ownership-stage">
                <div className="asset-crosshair">
                  <span /> <span />
                </div>
                <div
                  className="raw-source source-a"
                  style={{
                    transform: `translate(${mix(-180, -32, range(progress, 0, 0.55))}px,${mix(-60, -20, range(progress, 0, 0.55))}px) rotate(${mix(-12, -2, progress)}deg)`,
                    opacity: 1 - range(progress, 0.35, 0.7),
                  }}
                >
                  <Braces size={25} />
                  <span>{tr('action_trace.json')}</span>
                </div>
                <div
                  className="raw-source source-b"
                  style={{
                    transform: `translate(${mix(200, 35, range(progress, 0, 0.55))}px,${mix(170, 30, range(progress, 0, 0.55))}px) rotate(${mix(10, 1, progress)}deg)`,
                    opacity: 1 - range(progress, 0.35, 0.7),
                  }}
                >
                  <AudioLines size={25} />
                  <span>{tr('what_i_learned.wav')}</span>
                </div>
                <div
                  style={{
                    transform: `translateY(${mix(55, 0, progress)}px) rotate(${mix(4, 0, progress)}deg) scale(${mix(0.86, 1, progress)})`,
                  }}
                >
                  <AssetCertificate progress={progress} />
                </div>
                <div
                  className="asset-seal"
                  style={{
                    opacity: range(progress, 0.65, 0.78),
                    transform: `translateY(${mix(20, 0, range(progress, 0.65, 0.8))}px)`,
                  }}
                >
                  <ShieldCheck size={18} />
                  <span>
                    {tr('YOUR SOURCE. YOUR LICENSE.')}
                    <small>{tr('Ownership record anchored on-chain.')}</small>
                  </span>
                  <Check size={16} />
                </div>
                <span className="asset-stage-caption">
                  {tr('ILLUSTRATIVE ASSET · REGISTRATION IS SIMULATED IN THIS PREVIEW')}
                </span>
              </div>
            </div>
          </>
        )
      }}
    </Scene>
  )
}

export function Settlement({ standalone = false, chapterNumber }) {
  return (
    <Scene
      id={standalone ? 'settlement' : 'the-exchange'}
      name="Follow an on-chain knowledge purchase"
      className="settlement-scene"
      travel={260}
    >
      {({ progress, seek, manual, resume }) => {
        const stage = Math.min(3, Math.floor(progress * 4))
        const payout = range(progress, 0.5, 0.78)
        return (
          <>
            <div className="scene-topline">
              <IndexLabel number={chapterNumber || (standalone ? '02' : '04')} light>
                {tr('FOLLOW THE TRANSACTION')}
              </IndexLabel>
              <span className="simulation-stamp">
                <i />
                {tr(' ILLUSTRATIVE SETTLEMENT')}
              </span>
            </div>
            <div className="settlement-heading">
              <h2>
                {tr('AI gets the knowledge.')}
                <br />
                <span>{tr('You get the payout.')}</span>
              </h2>
              <p>
                {tr('One purchase. One Solana transaction.')}
                <br />
                {tr('The program pays the creator, records the new owner and unlocks the content.')}
              </p>
            </div>
            <MobileChapters
              labels={['Choose', 'Pay LIVD', 'Ownership', 'Get access']}
              descriptions={[
                'The AI buyer chooses an asset and agrees to the rights being offered.',
                'The buyer signs a 120 LIVD devnet payment tied to the agreed terms.',
                'The asset registry changes owner. The human source remains attached.',
                'Example complete: 120 LIVD reaches the creator. This devnet release charges no platform fee. The buyer receives licensed file access.',
              ]}
              progress={progress}
              seek={seek}
              manual={manual}
              resume={resume}
              label="Follow the LIVD purchase"
            />
            <div className={`settlement-machine settlement-stage-${stage}`}>
              <div className="settlement-party buyer-party">
                <span className="machine-label">{tr('01 / AI BUYER')}</span>
                <Cpu size={32} strokeWidth={1.1} />
                <h3>
                  {tr('Build with')}
                  <br />
                  {tr('human intelligence.')}
                </h3>
                <div className="machine-amount">
                  <strong>{tr('1.2')}</strong>
                  <span>{tr('SOL')}</span>
                </div>
                <small>{tr('SOL PAYMENT · ONE TRANSACTION')}</small>
                <div className="party-status">
                  {tr(
                    stage > 0 ? (
                      <>
                        <Check size={13} />
                        {tr(' PAYMENT AUTHORIZED')}
                      </>
                    ) : (
                      <>{tr('SELECT A KNOWLEDGE ASSET')}</>
                    ),
                  )}
                </div>
              </div>
              <div className="settlement-wire wire-one">
                <span>{tr('PAYMENT')}</span>
                <div>
                  <i style={{ transform: `scaleX(${range(progress, 0.15, 0.4)})` }} />
                  <b style={{ left: `${range(progress, 0.15, 0.4) * 100}%` }} />
                </div>
                <ArrowRight size={16} />
              </div>
              <div className="contract-machine">
                <div className="contract-machine-top">
                  <span>{tr('EXPERLOOM PROTOCOL')}</span>
                  <i />
                </div>
                <div className="contract-icon">
                  <Link2 size={30} />
                  <span className="contract-bracket">{tr('[')}</span>
                  <span className="contract-bracket">{tr(']')}</span>
                </div>
                <h3>
                  {tr('VERIFIED')}
                  <br />
                  {tr('PAYMENT')}
                </h3>
                <div className="contract-checks">
                  {[
                    ['Purchase terms', 0.15],
                    ['SOL settlement', 0.38],
                    ['Ownership transferred', 0.55],
                    ['Creator payout', 0.7],
                  ].map(([text, t]) => (
                    <span key={text} className={progress > t ? 'complete' : ''}>
                      {tr(text)}
                      {tr(progress > t ? <Check size={13} /> : <i />)}
                    </span>
                  ))}
                </div>
                <div className="contract-chain">{tr('SOLANA / DEVNET')}</div>
              </div>
              <div className="settlement-wire wire-two">
                <span>{tr('YOUR SHARE')}</span>
                <div>
                  <i style={{ transform: `scaleX(${payout})` }} />
                  <b style={{ left: `${payout * 100}%` }} />
                </div>
                <ArrowRight size={16} />
              </div>
              <div className="settlement-party creator-party">
                <span className="machine-label">{tr('02 / HUMAN CREATOR')}</span>
                <Wallet size={32} strokeWidth={1.1} />
                <h3>
                  {tr('The person')}
                  <br />
                  {tr('behind the insight.')}
                </h3>
                <div className="machine-amount">
                  <strong>{tr((1.08 * payout).toFixed(2))}</strong>
                  <span>{tr('SOL')}</span>
                </div>
                <small>{tr('90% TO THE CREATOR / DEVNET')}</small>
                <div className="party-status">
                  {tr(
                    stage > 2 ? (
                      <>
                        <CheckCheck size={13} />
                        {tr(' RECEIVED IN YOUR WALLET')}
                      </>
                    ) : (
                      <>{tr('AWAITING SETTLEMENT')}</>
                    ),
                  )}
                </div>
              </div>
            </div>
            <div className="settlement-bottom">
              <div
                className="license-delivery"
                style={{ opacity: mix(0.3, 1, range(progress, 0.45, 0.72)) }}
              >
                <Fingerprint size={18} />
                <span>
                  {tr('AI BUYER RECEIVES')}
                  <em>{tr('Ownership record + IPFS access')}</em>
                </span>
                <span>{tr('↗ EXPERLOOM PROGRAM')}</span>
              </div>
              <div className="fee-footnote">
                <span>{tr('DEVNET PLATFORM FEE')}</span>
                <strong>
                  {tr('0.12 SOL ')}
                  <small>{tr('10%')}</small>
                </strong>
              </div>
              <Link to="/protocol" className="story-text-link">
                {tr('Why a blockchain?')}
                <ArrowUpRight size={16} />
              </Link>
            </div>
            <ChapterRail
              labels={[
                'Choose the knowledge',
                'Pay in SOL',
                'Transfer ownership',
                'Unlock IPFS access',
              ]}
              progress={progress}
              onJump={seek}
            />
          </>
        )
      }}
    </Scene>
  )
}

function ExperienceVision() {
  const [mode, setMode] = useState('perspective')
  const example =
    mode === 'perspective'
      ? {
          film: 'perspective',
          input: 'A busy, unfamiliar place.',
          state: 'Uncertainty → recognition',
          action: 'Look for a familiar signal.',
          outcome: 'Confidence changes the next decision.',
        }
      : {
          film: 'knowledge',
          input: 'A new API. An undocumented failure.',
          state: 'Assumption → new understanding',
          action: 'Reuse a tested fix, with its context.',
          outcome: 'One person’s discovery helps the next.',
        }
  return (
    <Scene
      id="experience-vision"
      name="The Experience Model vision"
      className="vision-scene"
      travel={205}
    >
      {({ progress }) => (
        <>
          <div className="vision-media">
            <Film name={example.film} progress={progress} />
            <div />
          </div>
          <div className="scene-topline">
            <IndexLabel number="05" light>
              {tr('THE EXPERIENCE MODEL')}
            </IndexLabel>
            <span>{tr('A RESEARCH DIRECTION')}</span>
          </div>
          <div className="vision-copy">
            <h2>
              {tr('Beyond what')}
              <br />
              {tr('happened.')}
              <br />
              <span>{tr('What it meant.')}</span>
            </h2>
            <p>
              {tr('A situation changes what you know, believe, and feel.')}
              <br />
              {tr('Those changes shape what you do next.')}
            </p>
            <p className="vision-short">{tr('That’s the human loop we want AI to learn from.')}</p>
            <Link to="/experience-model" className="story-text-link">
              {tr('Explore the Experience Model')}
              <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="experience-loop-panel">
            <div className="loop-tabs">
              <button
                type="button"
                className={mode === 'perspective' ? 'active' : ''}
                onClick={() => setMode('perspective')}
              >
                {tr('Lived experience')}
              </button>
              <button
                type="button"
                className={mode === 'knowledge' ? 'active' : ''}
                onClick={() => setMode('knowledge')}
              >
                {tr('New knowledge')}
              </button>
            </div>
            <div className="loop-heading">
              <span>{tr('AN EXPERIENCE, STRUCTURED')}</span>
              <span>{tr('↻')}</span>
            </div>
            {[
              ['01', 'SITUATION', example.input],
              ['02', 'INTERNAL CHANGE', example.state],
              ['03', 'ACTION', example.action],
              ['04', 'OUTCOME → LEARNING', example.outcome],
            ].map(([n, label, body], i) => (
              <div
                className={`experience-loop-step ${progress > i * 0.18 + 0.08 ? 'revealed' : ''}`}
                key={label}
              >
                <span>{tr(n)}</span>
                <div>
                  <small>{tr(label)}</small>
                  <strong>{tr(body)}</strong>
                </div>
                {tr(
                  i === 3 ? <span className="loop-back">{tr('↻')}</span> : <ArrowDown size={13} />,
                )}
              </div>
            ))}
            <div className="loop-caption">{tr('CONCEPT EXAMPLE · NOT A TRAINED MODEL OUTPUT')}</div>
          </div>
          <div className="vision-bottom">
            <span>{tr('TEXT + VIDEO + AUDIO + ACTIONS + PERSPECTIVE')}</span>
            <span>{tr('DIFFERENT PEOPLE. DIFFERENT INTERNAL WORLDS.')}</span>
          </div>
        </>
      )}
    </Scene>
  )
}

function Buyers() {
  return (
    <section className="buyers-section">
      <Reveal>
        <IndexLabel number="06">{tr('WHY AI TEAMS BUY')}</IndexLabel>
        <div className="buyers-heading">
          <h2>
            {tr('The next capability')}
            <br />
            {tr('isn’t always ')}
            <span>{tr('online.')}</span>
          </h2>
          <p>
            {tr('Models need more than more data.')}
            <br />
            {tr('They need the right human context.')}
          </p>
        </div>
      </Reveal>
      <div className="buyer-outcomes">
        {[
          [
            '01',
            'Teach a new skill.',
            'Robotics & embodied AI',
            'Demonstrations, corrections, and outcomes from people doing the real thing.',
            'robotics',
          ],
          [
            '02',
            'Know what just changed.',
            'Agents & specialist models',
            'Fresh workflows, niche professional judgment, and solutions beyond yesterday’s training set.',
            'knowledge',
          ],
          [
            '03',
            'Understand the difference.',
            'Human behavior & product research',
            'How different people perceive, use, and respond to the same situation.',
            'human',
          ],
        ].map(([n, title, tag, body, film]) => (
          <Reveal className="buyer-outcome" key={n}>
            <div className="buyer-film">
              <Film name={film} />
              <span>{tr(n)}</span>
            </div>
            <div>
              <span className="buyer-domain">{tr(tag)}</span>
              <h3>{tr(title)}</h3>
              <p>{tr(body)}</p>
              <Link
                to={`/explore?q=${film === 'robotics' ? 'robotics' : film === 'knowledge' ? 'API' : 'perspective'}`}
                className="dark-link story-text-link"
              >
                {tr('Explore the data')}
                <ArrowUpRight size={15} />
              </Link>
            </div>
          </Reveal>
        ))}
      </div>
      <Reveal className="buyer-strip">
        <span>
          <ShieldCheck size={18} />
          {tr(' EXPLICIT USAGE RIGHTS')}
        </span>
        <span>
          <Fingerprint size={18} />
          {tr(' A TRACEABLE HUMAN SOURCE')}
        </span>
        <span>
          <Sparkles size={18} />
          {tr(' KNOWLEDGE THAT KEEPS EVOLVING')}
        </span>
      </Reveal>
    </section>
  )
}

function ExchangePreview() {
  const { experiences } = useStore()
  const display = experiences.filter((e) => !e.id.startsWith('craft')).slice(0, 3)
  return (
    <section className="home-exchange">
      <Reveal>
        <div className="exchange-section-top">
          <IndexLabel number="07">{tr('THE KNOWLEDGE EXCHANGE')}</IndexLabel>
          <span>{tr('ILLUSTRATIVE ASSETS / REAL POSSIBILITIES')}</span>
        </div>
        <div className="exchange-section-heading">
          <h2>
            {tr('What only')}
            <br />
            <span>{tr('people can teach.')}</span>
          </h2>
          <Link className="story-button ink-button" to="/explore">
            {tr('Enter the exchange')}
            <ArrowUpRight size={20} />
          </Link>
        </div>
      </Reveal>
      <div className="knowledge-table-caption">
        <span>{tr('THE ASSET')}</span>
        <span>{tr('THE HUMAN SOURCE')}</span>
        <span>{tr('THE RIGHTS')}</span>
      </div>
      {display.map((item, index) => (
        <KnowledgeRow key={item.id} item={item} index={index} />
      ))}
      <div className="exchange-footnote">
        {tr('Discover a contribution. Inspect the source. Choose the rights. Pay the person.')}
      </div>
    </section>
  )
}

function Closing() {
  return (
    <Scene
      id="a-common-future"
      name="A future owned by its human sources"
      className="closing-scene"
      travel={155}
    >
      {({ progress }) => (
        <>
          <Film name="connection" progress={progress} />
          <div className="closing-shade" />
          <div className="closing-copy">
            <IndexLabel number="↗" light>
              {tr('COMMON INTELLIGENCE. HUMAN OWNERSHIP.')}
            </IndexLabel>
            <h2>
              {tr('The future of AI')}
              <br />
              {tr('has a human source.')}
              <br />
              <span>{tr('It could be you.')}</span>
            </h2>
            <div>
              <Link className="story-button" to="/contribute">
                {tr('Create a knowledge asset')}
                <Plus size={19} />
              </Link>
              <Link className="story-text-link" to="/requests">
                {tr('Find an experience request')}
                <ArrowUpRight size={18} />
              </Link>
            </div>
          </div>
          <div className="closing-bottom">
            <span>{tr('KNOWLEDGE IS HUMAN.')}</span>
            <span>{tr('VALUE SHOULD BE, TOO.')}</span>
          </div>
        </>
      )}
    </Scene>
  )
}

const questions = [
  {
    q: 'What can I contribute?',
    a: 'A professional insight, an API walkthrough, a physical demonstration, a product-use session, or a perspective on a real situation. The useful part is the context: what happened, what you did, and what you learned. Only share material you have the right and permission to license.',
  },
  {
    q: 'How does knowledge ownership transfer?',
    a: 'A purchase sends LIVD, the proposed SPL Token token, to the seller through the exchange contract. The contract updates the asset’s ownership registry. The buyer then obtains access to the encrypted contribution stored on IPFS. Buying a token does not automatically buy copyright, the person’s identity, or unrestricted rights to their data.',
  },
  {
    q: 'Why use a blockchain?',
    a: 'The production design uses a shared record for provenance and license ownership, a shared registry of transferable knowledge assets, and smart contracts that settle SPL Token payments and contributor splits. These records can be checked outside one company’s private database. A chain cannot independently verify that an uploaded claim is true or detect every unauthorized use.',
  },
  {
    q: 'Which network does this use?',
    a: 'This release uses Solana devnet. LIVD payments are verified on the network, encrypted files are pinned to IPFS, and a shared backend records access and defined rights. Mainnet deployment is a separate future decision.',
  },
]
export default function Home() {
  return (
    <div className="new-home">
      <Hero />
      <Imbalance />
      <LivingKnowledge />
      <Ownership />
      <Settlement />
      <ExperienceVision />
      <Buyers />
      <ExchangePreview />
      <section className="story-faq">
        <Reveal>
          <IndexLabel number="?">{tr('A FEW CLEAR ANSWERS')}</IndexLabel>
          <h2>{tr('Understand the exchange.')}</h2>
        </Reveal>
        <Accordion items={questions.map((item) => [item.q, item.a])} />
      </section>
      <Closing />
    </div>
  )
}
