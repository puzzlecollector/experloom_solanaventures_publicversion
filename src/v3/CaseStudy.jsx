import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  Play,
  Braces,
  Hand,
  Brain,
  Users,
  Glasses,
  RotateCcw,
  Volume2,
  MoveUpRight,
  Fingerprint,
  Sparkles,
} from 'lucide-react'
import { Scene, Film, IndexLabel, range } from '../story'
import { useSound, SceneChime } from './Sound'

function ApiExample() {
  const [experienced, setExperienced] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const { cue } = useSound()
  const run = () => {
    setAttempted(true)
    cue(experienced ? 'success' : 'click')
  }
  return (
    <div className="case-console api-console">
      <div className="console-heading">
        <Braces size={19} />
        <span>NEW API / SAME GOAL</span>
        <i className={experienced ? 'signal-ready' : ''} />
      </div>
      <div className="console-code">
        <span>POST /v2/create</span>
        <code>
          {'{'}
          <br />
          &nbsp; task: <em>"create_order"</em>,<br />
          &nbsp; api_version: <em>"2026-12"</em>
          {experienced && (
            <>
              ,
              <br />
              &nbsp; idempotency_key: <b>"one-order"</b>
            </>
          )}
          <br />
          {'}'}
        </code>
      </div>
      <div
        className={`api-response ${attempted ? (experienced ? 'is-success' : 'is-error') : ''}`}
        aria-live="polite"
      >
        <span>
          {attempted ? (experienced ? '200 / SUCCESS' : '409 / REQUEST REJECTED') : 'READY TO TRY'}
        </span>
        <p>
          {attempted
            ? experienced
              ? 'The new requirement is included. One request, one order.'
              : 'The new version requires an idempotency key. The old example did not include one.'
            : 'Try the documented request. Then add what a person discovered.'}
        </p>
      </div>
      <label className="experience-switch">
        <input
          type="checkbox"
          checked={experienced}
          onChange={(e) => {
            setExperienced(e.target.checked)
            setAttempted(false)
          }}
        />
        <span />
        <div>
          <strong>Add the human experience</strong>
          <small>A tested fix, with its version and context.</small>
        </div>
      </label>
      <button className="case-action" onClick={run}>
        <Play size={15} />
        Try the request
        <ArrowUpRight size={17} />
      </button>
      <small className="example-disclosure">Interactive illustration. No external API call.</small>
    </div>
  )
}

function RobotExample() {
  const [support, setSupport] = useState(false)
  const [force, setForce] = useState(65)
  const stable = support && force >= 15 && force <= 40
  const { cue } = useSound()
  return (
    <div className="case-console robot-console">
      <div className="console-heading">
        <Hand size={19} />
        <span>A HUMAN CORRECTION</span>
        <i className={stable ? 'signal-ready' : ''} />
      </div>
      <div className="grasp-visual">
        <svg
          viewBox="0 0 350 180"
          role="img"
          aria-label={stable ? 'Object supported from below' : 'Object held with excessive squeeze'}
        >
          <defs>
            <radialGradient id="object-shade">
              <stop stopColor="#b2e6ee" stopOpacity=".4" />
              <stop offset="1" stopColor="#1e4c54" stopOpacity=".1" />
            </radialGradient>
          </defs>
          <circle
            cx="175"
            cy="80"
            r="50"
            fill="url(#object-shade)"
            stroke="currentColor"
            strokeWidth="1"
          />
          <path
            d="M90 30 Q70 60 80 103 L115 120 M260 30 Q280 60 270 103 L235 120"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d={support ? 'M115 155 Q175 106 235 155' : 'M115 155 Q175 180 235 155'}
            fill="none"
            stroke={support ? '#c6ff45' : '#546b70'}
            strokeWidth="3"
          />
          <path
            d="M175 18V0 M175 140v35 M105 80H60 M245 80h45"
            stroke="currentColor"
            strokeDasharray="3 5"
          />
          <circle cx="175" cy="80" r="4" fill="currentColor" />
        </svg>
        <span>
          {stable
            ? 'SUPPORTED / STABLE'
            : support
              ? 'ADJUST THE PRESSURE'
              : 'SLIP → INSTINCT TO SQUEEZE'}
        </span>
      </div>
      <label className="force-control">
        Gripper pressure{' '}
        <strong>
          {force}
          <small> / 100</small>
        </strong>
        <input
          type="range"
          min="5"
          max="90"
          value={force}
          onChange={(event) => setForce(Number(event.target.value))}
          aria-label="Gripper pressure"
        />
      </label>
      <button
        className={`case-action ${support ? 'selected' : ''}`}
        onClick={() => {
          setSupport(!support)
          if (!support) {
            setForce(25)
            cue('success')
          }
        }}
      >
        <Hand size={17} />
        {support ? 'Human correction applied' : 'Add support from below'}
        {support ? <Check size={18} /> : <ArrowRight size={18} />}
      </button>
      <p className="case-result" aria-live="polite">
        {stable
          ? 'Lower pressure. Better support. The correction changes the result.'
          : 'Force alone does not explain the skill. The angle and support matter.'}
      </p>
      <small className="example-disclosure">
        Illustrative control rule, not a robotics benchmark.
      </small>
    </div>
  )
}

function ExpertExample() {
  const [choice, setChoice] = useState(0)
  return (
    <div className="case-console expert-console">
      <div className="console-heading">
        <Brain size={19} />
        <span>KNOWING WHAT TO ASK</span>
        <i />
      </div>
      <blockquote>“I understand the words. I’m still not comfortable signing.”</blockquote>
      <span className="choice-label">What does the expert do next?</span>
      <div className="expert-choices">
        <button onClick={() => setChoice(0)} className={choice === 0 ? 'active' : ''}>
          <span>01</span>Repeat the explanation.
          <ArrowUpRight size={16} />
        </button>
        <button onClick={() => setChoice(1)} className={choice === 1 ? 'active' : ''}>
          <span>02</span>Ask what feels unresolved.
          <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="expert-insight" aria-live="polite">
        <span>{choice ? 'THE EXPERIENCE ADDS CONTEXT' : 'THE WORDS ARE ONLY ONE PART'}</span>
        <h3>{choice ? 'The issue was trust.' : 'More detail. Same hesitation.'}</h3>
        <p>
          {choice
            ? 'In this fictional case, the person fears losing control. The expert addresses that concern before continuing.'
            : 'A technically accurate explanation can miss the concern driving someone’s decision.'}
        </p>
      </div>
      <small className="example-disclosure">Fictional teaching case. No client information.</small>
    </div>
  )
}

function PerspectiveExample() {
  const [person, setPerson] = useState('quiet')
  const quiet = person === 'quiet'
  return (
    <div className="case-console perspective-console">
      <div className="console-heading">
        <Users size={19} />
        <span>ONE PLACE / TWO PERSPECTIVES</span>
        <i />
      </div>
      <div className="person-selector" role="group" aria-label="Choose a perspective">
        <button className={quiet ? 'active' : ''} onClick={() => setPerson('quiet')}>
          I need quiet.
        </button>
        <button className={!quiet ? 'active' : ''} onClick={() => setPerson('social')}>
          I want energy.
        </button>
      </div>
      <div className="place-label">
        <Volume2 size={24} />
        <div>
          <strong>A lively café.</strong>
          <span>Same music. Same crowd. Same evening.</span>
        </div>
      </div>
      <div className="perspective-reading" aria-live="polite">
        <span>WHAT THE EXPERIENCE MEANS</span>
        <h3>{quiet ? '“A little too much.”' : '“Exactly my kind of place.”'}</h3>
        <p>
          {quiet
            ? 'After a long day, the crowd feels tiring. A quieter table changes the decision.'
            : 'Meeting friends, the crowd feels welcoming. The atmosphere is the reason to stay.'}
        </p>
      </div>
      <div className="person-context">
        <span>PERSONAL CONTEXT</span>
        <strong>
          {quiet
            ? 'Tired → seeking calm → chooses a quiet corner'
            : 'Social → seeking connection → joins the room'}
        </strong>
      </div>
      <small className="example-disclosure">
        Illustrative perspectives, not a prediction about you.
      </small>
    </div>
  )
}

function WearableExample() {
  const [after, setAfter] = useState(false)
  return (
    <div className="case-console wearable-console">
      <div className="console-heading">
        <Glasses size={19} />
        <span>A PRODUCT KEEPS CHANGING</span>
        <i />
      </div>
      <div className="release-selector" role="group" aria-label="Choose a product version">
        <button className={!after ? 'active' : ''} onClick={() => setAfter(false)}>
          Before the update
        </button>
        <button className={after ? 'active' : ''} onClick={() => setAfter(true)}>
          After the update
        </button>
      </div>
      <div className="session-timeline">
        <span>
          <i />
          Ask
        </span>
        <span className={after ? '' : 'friction'}>
          <i />
          {after ? 'Acknowledged' : 'Uncertain'}
        </span>
        <span className={after ? '' : 'friction'}>
          <i />
          {after ? 'Continue' : 'Repeat'}
        </span>
      </div>
      <div className="device-feedback" aria-live="polite">
        <span>THE PERSON’S FEEDBACK</span>
        <h3>{after ? '“I knew it heard me.”' : '“Did it hear me?”'}</h3>
        <p>
          {after
            ? 'A new acknowledgement cue changes the session. A fresh recording tests whether the change helped.'
            : 'The feature works, but the person repeats the request because the response is unclear.'}
        </p>
      </div>
      <div className="repeat-demand">
        <RotateCcw size={20} />
        <p>
          New version.
          <br />
          <strong>New experience worth learning from.</strong>
        </p>
      </div>
      <small className="example-disclosure">
        Illustrative wearable study. No device-maker affiliation.
      </small>
    </div>
  )
}

const examples = {
  api: ApiExample,
  robot: RobotExample,
  expert: ExpertExample,
  perspective: PerspectiveExample,
  wearable: WearableExample,
}

export function CaseStudy({ item, compact = false }) {
  const Example = examples[item.kind]
  return (
    <Scene
      id={item.id}
      name={item.short}
      className={`cinema-section case-scene case-${item.kind}`}
      travel={compact ? 250 : 320}
    >
      {({ progress }) => {
        const phase = Math.min(2, Math.floor(progress * 3))
        return (
          <>
            <SceneChime stage={phase} progress={progress} />
            <div className="case-background">
              <Film name={item.film} progress={progress} auto />
              <div />
            </div>
            <div className="cinema-scene-inner" style={{ '--case-accent': item.accent }}>
              <div className="cinema-topline">
                <IndexLabel number={item.number} light>
                  {item.category}
                </IndexLabel>
                <span className="cinema-example-tag">A POSSIBLE USE CASE</span>
              </div>
              <div className="case-grid">
                <div className="case-copy">
                  <span className="case-kicker">WHAT CAN HUMAN EXPERIENCE TEACH?</span>
                  <h2>
                    {item.title[0]}
                    <br />
                    <em>{item.title[1]}</em>
                  </h2>
                  <p>{item.description}</p>
                  <blockquote>{item.quote}</blockquote>
                  <div className="case-formats">
                    {item.formats.map((format) => (
                      <span key={format}>{format}</span>
                    ))}
                  </div>
                  <Link className="cinema-text-link" to={`/experience/${item.asset}`}>
                    Inspect the example asset
                    <ArrowUpRight size={19} />
                  </Link>
                </div>
                <div className="case-interactive">
                  <div className="case-interactive-label">
                    <Sparkles size={13} />
                    <span>TRY THE DIFFERENCE</span>
                  </div>
                  <Example />
                </div>
              </div>
              <div className="case-value-strip">
                <div>
                  <span>01 / WHAT YOU SHARE</span>
                  <p>{item.capture}</p>
                </div>
                <div>
                  <span>02 / WHO NEEDS IT</span>
                  <p>{item.buyer}</p>
                </div>
                <div>
                  <span>03 / WHY IT MATTERS</span>
                  <p>{item.value}</p>
                </div>
              </div>
              <div className="cinema-phases" aria-label="Story stages">
                {item.phases.map((text, index) => (
                  <div key={text} className={phase === index ? 'active' : ''}>
                    <i>
                      <b
                        style={{
                          transform: `scaleX(${range(progress, index / 3, (index + 1) / 3)})`,
                        }}
                      />
                    </i>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    {text}
                  </div>
                ))}
              </div>
            </div>
          </>
        )
      }}
    </Scene>
  )
}
