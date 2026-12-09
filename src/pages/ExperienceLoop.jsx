import { tr } from '../locale'
import { useState } from 'react'
import {
  ArrowRight,
  ArrowDown,
  RotateCcw,
  Fingerprint,
  Database,
  Brain,
  Activity,
  Check,
  Braces,
  Users,
} from 'lucide-react'
import { Scene, Film, IndexLabel, ChapterRail, MobileChapters, range, mix } from '../story'

export default function ExperienceLoop() {
  const [mode, setMode] = useState('person')
  const human = mode === 'person'
  const steps = human
    ? [
        {
          label: 'SITUATION',
          title: 'The café is crowded.',
          text: 'People talking. An unfamiliar room. A seat by the door.',
          icon: Activity,
        },
        {
          label: 'PERSON + HISTORY',
          title: 'The meaning is personal.',
          text: 'A noise-sensitive visitor feels overwhelmed. A regular feels at home.',
          icon: Brain,
        },
        {
          label: 'ACTION',
          title: 'Their choices diverge.',
          text: 'One asks for a quieter table. Another joins the conversation.',
          icon: ArrowRight,
        },
        {
          label: 'OUTCOME + LEARNING',
          title: 'The experience changes them.',
          text: 'A good accommodation builds trust. A familiar face changes the next visit.',
          icon: RotateCcw,
        },
      ]
    : [
        {
          label: 'SITUATION',
          title: 'An API changed yesterday.',
          text: 'A valid request fails. Yesterday’s documentation offers no answer.',
          icon: Braces,
        },
        {
          label: 'PERSON + HISTORY',
          title: 'Someone has tried it.',
          text: 'A developer notices the new idempotency requirement in a response.',
          icon: Brain,
        },
        {
          label: 'ACTION',
          title: 'Use the fresh knowledge.',
          text: 'Add one request key. Retry the operation once. Inspect the response.',
          icon: ArrowRight,
        },
        {
          label: 'OUTCOME + LEARNING',
          title: 'The result becomes experience.',
          text: 'The request succeeds. A versioned episode can help the next builder.',
          icon: RotateCcw,
        },
      ]
  return (
    <Scene
      id="experience-loop"
      name="How an Experience Model connects world, person, and outcome"
      className="experience-loop-scene"
      travel={245}
    >
      {({ progress, seek, manual, resume }) => {
        const stage = Math.min(3, Math.floor(progress * 4))
        return (
          <>
            <div className="scene-topline">
              <IndexLabel number="01" light>
                {tr('A TWO-WAY RELATIONSHIP')}
              </IndexLabel>
              <span>{tr('CONCEPTUAL LEARNING LOOP')}</span>
            </div>
            <div className="experience-loop-heading">
              <h2>
                {tr('The world changes a person.')}
                <br />
                <span>{tr('The person changes what happens.')}</span>
              </h2>
              <div className="loop-mode-switch">
                <button
                  type="button"
                  className={human ? 'active' : ''}
                  aria-pressed={human}
                  onClick={() => setMode('person')}
                >
                  <Users size={14} />
                  {tr('Human perspective')}
                </button>
                <button
                  type="button"
                  className={!human ? 'active' : ''}
                  aria-pressed={!human}
                  onClick={() => setMode('knowledge')}
                >
                  <Braces size={14} />
                  {tr('New knowledge')}
                </button>
              </div>
            </div>
            <MobileChapters
              labels={['Situation', 'History', 'Action', 'Learning']}
              descriptions={steps.map((step) => step.text)}
              progress={progress}
              seek={seek}
              manual={manual}
              resume={resume}
              label="Explore the two-way learning loop"
            />
            <div className="experience-loop-body">
              <div className="loop-film">
                <Film name={human ? 'v4-loop-person' : 'v4-loop-knowledge'} progress={progress} />
                <div />
                <span>
                  <Fingerprint size={15} />
                  {tr('A HUMAN EXPERIENCE HAS CONTEXT')}
                </span>
              </div>
              <div className="loop-nodes">
                {steps.map((step, i) => (
                  <div
                    className={`loop-node ${stage === i ? 'active' : ''} ${stage > i ? 'complete' : ''}`}
                    key={step.label}
                  >
                    <span className="loop-node-index">
                      {tr(stage > i ? <Check size={12} /> : String(i + 1).padStart(2, '0'))}
                    </span>
                    <step.icon size={19} strokeWidth={1.3} />
                    <div>
                      <span>{tr(step.label)}</span>
                      <h3>{tr(step.title)}</h3>
                      <p>{tr(step.text)}</p>
                    </div>
                    <i style={{ transform: `scaleX(${range(progress, i / 4, (i + 1) / 4)})` }} />
                  </div>
                ))}
              </div>
            </div>
            <div className="loop-return">
              <RotateCcw size={13} />
              <span>{tr('THE NEXT SITUATION BEGINS WITH A DIFFERENT HISTORY.')}</span>
              <a href="#lab">
                {tr('Try changing the inputs')}
                <ArrowDown size={13} />
              </a>
            </div>
            <ChapterRail
              labels={[
                'Observe the situation',
                'Interpret through experience',
                'Choose an action',
                'Learn from what changed',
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
