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
  Fingerprint,
  Layers3,
  Brain,
  Users,
  Play,
  Plus,
  RotateCcw,
} from 'lucide-react'
import { Scene, Film, IndexLabel, range } from '../story'
import { SceneChime, useSound } from './Sound'

const roadConditions = [
  {
    label: 'Daylight',
    image: 'v3-road-day',
    detail: 'Clear view / dry surface',
    tags: ['Daylight', 'Urban road', 'Dry'],
    match: false,
  },
  {
    label: 'Rain',
    image: 'v3-road-rain',
    detail: 'Rain / reflections / reduced contrast',
    tags: ['Wet road', 'Moving traffic', 'Wipers'],
    match: true,
  },
  {
    label: 'Low visibility',
    image: 'v3-road-glare',
    detail: 'Wet glass / obscured scene',
    tags: ['Rain', 'Blurred markings', 'Needs review'],
    match: false,
  },
]

function RoadExample() {
  const [selected, setSelected] = useState(0)
  const scenario = roadConditions[selected]
  return (
    <div className="case-console road-console">
      <div className="console-heading">
        <CarFront size={19} />
        <span>FIND THE MISSING CONDITIONS</span>
        <i />
      </div>
      <div className="scenario-switch" role="group" aria-label="Road condition">
        {roadConditions.map((item, index) => (
          <button
            key={item.label}
            aria-pressed={selected === index}
            className={selected === index ? 'active' : ''}
            onClick={() => setSelected(index)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className={`road-preview road-condition-${selected}`}>
        <img
          src={`/media/story/${scenario.image}.webp`}
          alt={`Illustrative road scene: ${scenario.detail}`}
          loading="lazy"
        />
        <div className="road-crosshair" aria-hidden="true" />
        <span className="road-preview-caption">ILLUSTRATIVE SCENE LABELS</span>
        <div className="road-label">
          <span />
          {scenario.detail}
        </div>
      </div>
      <div className="road-tags">
        {scenario.tags.map((tag) => (
          <span key={tag}>{tag}</span>
        ))}
      </div>
      <div className={`brief-match ${scenario.match ? 'matches' : ''}`} aria-live="polite">
        <span>{scenario.match ? <Check size={19} /> : <Layers3 size={19} />}</span>
        <div>
          <strong>
            {scenario.match
              ? 'A possible match.'
              : selected === 0
                ? 'Useful footage. Different brief.'
                : 'The missing detail matters.'}
          </strong>
          <p>
            {scenario.match
              ? 'This brief asks for wet roads with lane context. The original clip would still need quality and rights review.'
              : selected === 0
                ? 'This buyer needs wet-road conditions. Select Rain to see the relevant example.'
                : 'Rain alone is not enough. The buyer also needs visible road structure.'}
          </p>
        </div>
      </div>
      <small className="example-disclosure">
        Example matching logic. No detection model or acceptance decision.
      </small>
    </div>
  )
}

function TaskExample() {
  const [context, setContext] = useState(false)
  const { cue } = useSound()
  const steps = [
    ['00:02', 'Lay the shirt flat.', 'Goal: keep the sleeves aligned.'],
    ['00:09', 'The fabric catches.', 'Correction: release, flatten, then fold.'],
    ['00:16', 'Finish the fold.', 'Outcome: the edges stay aligned.'],
  ]
  return (
    <div className={`case-console task-console ${context ? 'has-context' : ''}`}>
      <div className="console-heading">
        <Hand size={19} />
        <span>A TASK BECOMES A SEQUENCE</span>
        <i />
      </div>
      <div className="task-preview">
        <img src="/media/story/v3-tasks.webp" alt="Hands packing a garment" loading="lazy" />
        <span>FOLD / ADJUST / FINISH</span>
        <div className="task-corners" aria-hidden="true" />
      </div>
      <div className="task-sequence" aria-live="polite">
        {steps.map(([time, action, note], index) => (
          <div key={time} className={context && index === 1 ? 'is-correction' : ''}>
            <span>{time}</span>
            <div>
              <strong>{action}</strong>
              {context && <p>{note}</p>}
            </div>
            {context && <Check size={15} />}
          </div>
        ))}
      </div>
      <button
        className="case-action"
        aria-pressed={context}
        onClick={() => {
          setContext(!context)
          cue(context ? 'click' : 'success')
        }}
      >
        {context ? <RotateCcw size={16} /> : <Plus size={16} />}{' '}
        {context ? 'Show the video alone' : 'Add the person’s context'}
        <ArrowRight size={17} />
      </button>
      <small className="example-disclosure">
        Illustrative annotation. Human video supports learning; it is not a robot-control trace.
      </small>
    </div>
  )
}

const voiceContexts = [
  {
    label: 'Quiet room',
    quote: '“Could you move it a little closer?”',
    need: 'A clean reference recording',
    context: 'Own voice · accurate transcript · quiet room',
    heights: [
      8, 14, 22, 30, 19, 11, 24, 37, 29, 17, 8, 17, 29, 41, 27, 15, 8, 13, 25, 33, 20, 10, 5, 16,
      26, 15, 9, 6,
    ],
  },
  {
    label: 'Natural pauses',
    quote: '“Could you… actually, a little closer?”',
    need: 'How people correct themselves',
    context: 'Own voice · pauses preserved · correction tagged',
    heights: [
      12, 27, 31, 19, 8, 4, 3, 3, 4, 10, 27, 38, 26, 19, 10, 3, 3, 8, 17, 24, 40, 32, 22, 13, 7, 5,
      3, 3,
    ],
  },
  {
    label: 'Local phrasing',
    quote: '“A wee bit closer, please.”',
    need: 'Language as people use it',
    context: 'Own voice · wording preserved · optional accent context',
    heights: [
      9, 19, 31, 23, 12, 7, 24, 40, 27, 17, 10, 8, 6, 15, 27, 37, 20, 11, 8, 26, 33, 21, 12, 8, 5,
      4, 3, 3,
    ],
  },
]

function VoiceExample() {
  const [selected, setSelected] = useState(0)
  const [annotated, setAnnotated] = useState(false)
  const item = voiceContexts[selected]
  return (
    <div className="case-console voice-console">
      <div className="console-heading">
        <AudioLines size={19} />
        <span>REAL SPEECH HAS TEXTURE</span>
        <i />
      </div>
      <div className="scenario-switch" role="group" aria-label="Speech context">
        {voiceContexts.map((v, i) => (
          <button
            key={v.label}
            className={selected === i ? 'active' : ''}
            aria-pressed={selected === i}
            onClick={() => {
              setSelected(i)
              setAnnotated(false)
            }}
          >
            {v.label}
          </button>
        ))}
      </div>
      <div className="voice-waveform" aria-hidden="true">
        {item.heights.map((h, i) => (
          <i key={i} style={{ height: `${h * 1.6}px`, '--wave-delay': `${i * 29}ms` }} />
        ))}
      </div>
      <blockquote>{item.quote}</blockquote>
      <div className="voice-learning" aria-live="polite">
        <span>{annotated ? 'THE BUYER GETS CONTEXT' : 'WHAT THE BUYER IS LOOKING FOR'}</span>
        <h3>{item.need}</h3>
        <p>
          {annotated
            ? item.context
            : 'The words, the delivery and the recording conditions belong together.'}
        </p>
      </div>
      <button
        className="case-action"
        aria-pressed={annotated}
        onClick={() => setAnnotated(!annotated)}
      >
        {annotated ? <Check size={16} /> : <Plus size={16} />}{' '}
        {annotated ? 'Context attached' : 'Attach the recording context'}
        <ArrowUpRight size={17} />
      </button>
      <small className="example-disclosure">
        Illustrative waveform and phrases. Recognition rights do not include voice cloning.
      </small>
    </div>
  )
}

function WearableExample() {
  const [context, setContext] = useState(false)
  return (
    <div className={`case-console pov-console ${context ? 'has-context' : ''}`}>
      <div className="console-heading">
        <ScanEye size={19} />
        <span>SEE THE TASK. UNDERSTAND THE GOAL.</span>
        <i />
      </div>
      <div className="pov-objects" aria-label="Three objects in an illustrative packing task">
        <div className="pov-item cup">
          <span />
          <small>Cup</small>
        </div>
        <div className={`pov-item box ${context ? 'selected' : ''}`}>
          <span />
          <small>Box {context && <Check size={13} />}</small>
        </div>
        <div className="pov-item cloth">
          <span />
          <small>Cloth</small>
        </div>
        <span className="pov-corner top" />
        <span className="pov-corner bottom" />
      </div>
      <blockquote>“Will it fit in there?”</blockquote>
      <div className="pov-reading" aria-live="polite">
        <span>{context ? 'THE PERSON ADDS THE INTENT' : 'A VIEW IS ONLY PART OF THE STORY'}</span>
        <h3>{context ? 'Pack the cup in the box.' : 'What is “it”? Where is “there”?'}</h3>
        <p>
          {context
            ? 'The person points out the cup, chooses the box, then adds padding. The goal and result stay with the clip.'
            : 'Objects are visible. The person’s goal is still missing.'}
        </p>
      </div>
      <button className="case-action" aria-pressed={context} onClick={() => setContext(!context)}>
        {context ? <RotateCcw size={16} /> : <Plus size={16} />}{' '}
        {context ? 'Show the view alone' : 'Add the goal and outcome'}
        <ArrowRight size={17} />
      </button>
      <small className="example-disclosure">
        Handwritten example. No vision model, device affiliation or measured AI result.
      </small>
    </div>
  )
}

function ExpertExample() {
  const [reason, setReason] = useState(false)
  return (
    <div className="case-console expert-console">
      <div className="console-heading">
        <Brain size={19} />
        <span>KNOWING WHAT TO ASK</span>
        <i />
      </div>
      <blockquote>“I understand the words. I’m still not comfortable signing.”</blockquote>
      <div className="expert-choices">
        <button
          aria-pressed={!reason}
          className={!reason ? 'active' : ''}
          onClick={() => setReason(false)}
        >
          Repeat the explanation.
          <ArrowUpRight size={16} />
        </button>
        <button
          aria-pressed={reason}
          className={reason ? 'active' : ''}
          onClick={() => setReason(true)}
        >
          Ask what feels unresolved.
          <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="expert-insight" aria-live="polite">
        <span>THE PRACTICAL JUDGMENT</span>
        <h3>{reason ? 'The issue was trust.' : 'More detail. Same hesitation.'}</h3>
        <p>
          {reason
            ? 'In this fictional teaching case, the expert asks about the concern behind the words before explaining again.'
            : 'The words can be accurate while the underlying concern remains unanswered.'}
        </p>
      </div>
      <small className="example-disclosure">Staged teaching example. No real client files.</small>
    </div>
  )
}

function PerspectiveExample() {
  const [social, setSocial] = useState(false)
  return (
    <div className="case-console perspective-console">
      <div className="console-heading">
        <Users size={19} />
        <span>ONE PLACE / TWO PERSPECTIVES</span>
        <i />
      </div>
      <div className="person-selector" role="group" aria-label="Choose a perspective">
        <button
          className={!social ? 'active' : ''}
          aria-pressed={!social}
          onClick={() => setSocial(false)}
        >
          I need quiet.
        </button>
        <button
          className={social ? 'active' : ''}
          aria-pressed={social}
          onClick={() => setSocial(true)}
        >
          I want energy.
        </button>
      </div>
      <div className="place-label">
        <AudioLines size={24} />
        <div>
          <strong>A lively café.</strong>
          <span>Same music. Same crowd. Same evening.</span>
        </div>
      </div>
      <div className="perspective-reading" aria-live="polite">
        <span>WHAT THE EXPERIENCE MEANS</span>
        <h3>{social ? '“Exactly my kind of place.”' : '“A little too much.”'}</h3>
        <p>
          {social
            ? 'Meeting friends, the crowd feels welcoming. The atmosphere is the reason to stay.'
            : 'After a long day, the crowd feels tiring. A quieter table changes the decision.'}
        </p>
      </div>
      <small className="example-disclosure">
        Illustrative self-reports, not inferred feelings or a trained model.
      </small>
    </div>
  )
}

const examples = {
  road: RoadExample,
  robot: TaskExample,
  voice: VoiceExample,
  wearable: WearableExample,
  expert: ExpertExample,
  perspective: PerspectiveExample,
}

export function CaseStudy({ item, compact = false }) {
  const Example = examples[item.kind]
  return (
    <Scene
      id={item.id}
      name={item.short}
      className={`cinema-section case-scene case-${item.kind} demand-case`}
      travel={compact ? 250 : 310}
    >
      {({ progress }) => {
        const phase = Math.min(2, Math.floor(progress * 3))
        return (
          <>
            <SceneChime stage={phase} progress={progress} />
            <div className="case-background">
              <Film name={item.film} progress={progress} />
              <div />
            </div>
            <div className="cinema-scene-inner" style={{ '--case-accent': item.accent }}>
              <div className="cinema-topline">
                <IndexLabel number={item.number} light>
                  {item.category}
                </IndexLabel>
                <span className="cinema-example-tag">ILLUSTRATIVE OPPORTUNITY</span>
              </div>
              <div className="case-grid">
                <div className="case-copy">
                  <span className="case-kicker">
                    {item.effort || 'THE VALUE OF HUMAN EXPERIENCE'}
                  </span>
                  <h2>
                    {item.title[0]}
                    <br />
                    <em>{item.title[1]}</em>
                  </h2>
                  <p>{item.description}</p>
                  <blockquote>{item.quote}</blockquote>
                  <div className="case-formats">
                    {item.formats.map((f) => (
                      <span key={f}>{f}</span>
                    ))}
                  </div>
                  <div className="case-cta-row">
                    <Link
                      className="cinema-text-link"
                      to={
                        item.request
                          ? `/requests?brief=${item.request}`
                          : `/experience/${item.asset}`
                      }
                    >
                      {item.request ? 'Read the example brief' : 'Inspect this experience'}
                      <ArrowUpRight size={19} />
                    </Link>
                    {item.request && (
                      <span className="case-reward">
                        <b>{item.reward ? `${item.reward} LIVD` : 'Defined rights'}</b>
                        <small>
                          {item.reward
                            ? 'example / accepted contribution'
                            : 'Original teaching case'}
                        </small>
                      </span>
                    )}
                  </div>
                </div>
                <div className="case-interactive">
                  <div className="case-interactive-label">
                    <Fingerprint size={13} />
                    <span>EXPLORE WHAT MAKES IT USEFUL</span>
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
                  <span>03 / WHY THEY WOULD BUY</span>
                  <p>{item.value}</p>
                </div>
              </div>
              <div className="cinema-phases" aria-label="Story stages">
                {item.phases.map((text, i) => (
                  <div key={text} className={phase === i ? 'active' : ''}>
                    <i>
                      <b style={{ transform: `scaleX(${range(progress, i / 3, (i + 1) / 3)})` }} />
                    </i>
                    <span>{String(i + 1).padStart(2, '0')}</span>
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
