import { tr } from '../locale'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ArrowRight,
  Plus,
  Minus,
  Check,
  RotateCcw,
  Download,
  Braces,
  Hand,
  Users,
  Fingerprint,
  Eye,
  Layers,
  GitBranch,
  Sparkles,
  Info,
  ChevronRight,
  BookOpen,
} from 'lucide-react'
import { Button, Eyebrow, Pill, Avatar } from '../components'
import { downloadJSON } from '../store'
import { PageFilm, Reveal } from '../story'
import ExperienceLoop from './ExperienceLoop'

const scenarios = {
  cafe: {
    label: 'Human perspective',
    icon: Users,
    title: 'The same busy café.',
    image: '/media/conversation.webp',
    observation: 'A room full of voices. A long shared table. Someone waves you over.',
    question: 'What feels inviting to one person can feel overwhelming to another.',
    profiles: [
      {
        name: 'First-time visitor',
        familiarity: 20,
        caution: 75,
        note: 'Unfamiliar with the room and sensitive to noise.',
      },
      {
        name: 'Local regular',
        familiarity: 85,
        caution: 25,
        note: 'Knows the room and enjoys lively conversation.',
      },
    ],
    experiences: [
      {
        id: 'quiet',
        title: 'A quieter corner helped',
        source: 'A visitor’s reflection',
        body: 'Moving away from the loudest table made it easier to follow a conversation.',
        kind: 'Human reflection',
      },
      {
        id: 'welcome',
        title: 'A familiar face changed the room',
        source: 'A regular’s reflection',
        body: 'Recognizing someone made the noisy space feel welcoming rather than chaotic.',
        kind: 'Human reflection',
      },
    ],
  },
  api: {
    label: 'New knowledge',
    icon: Braces,
    title: 'An API changed yesterday.',
    image: '/media/developer.webp',
    observation:
      'A valid request to a fictional API now returns HTTP 409. The old documentation has not changed.',
    question: 'A recent hands-on experience can carry knowledge an older model never saw.',
    profiles: [
      {
        name: 'First integration',
        familiarity: 15,
        caution: 80,
        note: 'New to the API. Prioritizes avoiding duplicate records.',
      },
      {
        name: 'Experienced builder',
        familiarity: 80,
        caution: 40,
        note: 'Knows the service and tests hypotheses quickly.',
      },
    ],
    experiences: [
      {
        id: 'key',
        title: 'The response described a new requirement',
        source: 'A developer’s walkthrough',
        body: 'Version 2.1 needs an idempotency key. Adding one changed the response from 409 to 201.',
        kind: 'Versioned tool experience',
      },
      {
        id: 'retry',
        title: 'Blind retries made the problem harder',
        source: 'An integration postmortem',
        body: 'Repeated retries hid the useful error details. Inspect the response and confirm a single operation.',
        kind: 'Failure and correction',
      },
    ],
  },
  grasp: {
    label: 'Physical skill',
    icon: Hand,
    title: 'A tomato starts to slip.',
    image: '/media/robotics.webp',
    observation:
      'A delicate, ripe tomato shifts as a gripper closes. More pressure could damage it.',
    question: 'A useful demonstration includes the correction, not just the successful final pose.',
    profiles: [
      {
        name: 'First attempt',
        familiarity: 10,
        caution: 85,
        note: 'Uncertain about force limits and object softness.',
      },
      {
        name: 'Practiced handler',
        familiarity: 90,
        caution: 35,
        note: 'Recognizes the slip and has handled similar objects.',
      },
    ],
    experiences: [
      {
        id: 'support',
        title: 'Support beats squeezing',
        source: 'A human demonstration',
        body: 'Rotate the hand and support the underside to stabilize the object at lower force.',
        kind: 'Action and outcome',
      },
      {
        id: 'force',
        title: 'The first squeeze was too strong',
        source: 'A correction episode',
        body: 'The demonstrator reduced force after noticing deformation and changed the contact angle.',
        kind: 'Failure and recovery',
      },
    ],
  },
}

function evaluateScenario(key, familiarity, caution, memory) {
  const familiar = familiarity >= 55
  const careful = caution >= 55
  const has = (id) => memory.includes(id)
  if (key === 'cafe')
    return {
      state: familiar
        ? 'Recognition and a sense of belonging'
        : careful
          ? 'Uncertainty and sensory overload'
          : 'Curiosity about an unfamiliar room',
      action:
        !familiar && careful
          ? has('quiet')
            ? 'Choose a quieter corner and invite one person over.'
            : 'Pause at the entrance and look for a less crowded spot.'
          : familiar && has('welcome')
            ? 'Join the familiar face at the shared table.'
            : 'Look around and start with a brief conversation.',
      outcome:
        !familiar && careful && has('quiet')
          ? 'A plausible route to a more comfortable conversation.'
          : familiar
            ? 'A plausible increase in social engagement.'
            : 'The next interaction supplies more context.',
      changed: has('quiet') || has('welcome'),
    }
  if (key === 'api')
    return {
      state: has('key')
        ? 'A new requirement is now available in memory'
        : 'The documentation and observed behavior disagree',
      action: has('key')
        ? careful
          ? 'Inspect the operation, set one idempotency key, and retry once.'
          : 'Test the new idempotency-key requirement in a sandbox.'
        : has('retry')
          ? 'Stop blind retries and inspect the error payload.'
          : familiar
            ? 'Inspect the new error response and isolate the changed behavior.'
            : 'Re-read the existing documentation and check request syntax.',
      outcome: has('key')
        ? 'The provided example predicts one successful record creation.'
        : 'More evidence is needed before a reliable fix is available.',
      changed: has('key') || has('retry'),
    }
  return {
    state: has('support')
      ? 'A lower-force recovery is available'
      : careful
        ? 'Concern about damaging a delicate object'
        : 'The object is unstable',
    action: has('support')
      ? 'Reorient the grasp and support the tomato from below.'
      : has('force')
        ? 'Reduce pressure and reassess the contact angle.'
        : careful
          ? 'Stop and request a demonstration before applying more force.'
          : 'Adjust the grip while observing for deformation.',
    outcome: has('support')
      ? 'The supplied demonstration suggests stability at lower force.'
      : has('force')
        ? 'Less deformation, with grasp stability still uncertain.'
        : 'The outcome depends on information not yet observed.',
    changed: has('support') || has('force'),
  }
}

export default function ExperienceModel() {
  const [scenario, setScenario] = useState('cafe')
  const [profile, setProfile] = useState(0)
  const [familiarity, setFamiliarity] = useState(20)
  const [caution, setCaution] = useState(75)
  const [memory, setMemory] = useState([])
  const [showLogic, setShowLogic] = useState(false)
  const current = scenarios[scenario]
  const output = useMemo(
    () => evaluateScenario(scenario, familiarity, caution, memory),
    [scenario, familiarity, caution, memory],
  )
  const pickScenario = (key) => {
    setScenario(key)
    setProfile(0)
    setFamiliarity(scenarios[key].profiles[0].familiarity)
    setCaution(scenarios[key].profiles[0].caution)
    setMemory([])
  }
  const pickProfile = (index) => {
    setProfile(index)
    setFamiliarity(current.profiles[index].familiarity)
    setCaution(current.profiles[index].caution)
  }
  const toggle = (id) =>
    setMemory((values) =>
      values.includes(id) ? values.filter((value) => value !== id) : [...values, id],
    )
  return (
    <div className="model-page">
      <PageFilm
        eyebrow="THE EXPERIENCE MODEL / RESEARCH VISION"
        title={
          <>
            {tr('The world happens.')}
            <br />
            <span>{tr('People experience it.')}</span>
          </>
        }
        description="Learn how situations change a person’s knowledge, beliefs, feelings, and behavior—and how those changes shape what happens next."
        film="v4-research"
        target="#lab"
        action="Enter the experience lab"
      />
      <ExperienceLoop />
      <section className="model-hero">
        <div className="model-hero-copy">
          <Eyebrow dot>{tr('EXPERLOOM RESEARCH / THE EXPERIENCE MODEL')}</Eyebrow>
          <h2>
            {tr('Beyond what happened.')}
            <br />
            <em>{tr('What it meant.')}</em>
          </h2>
          <p>
            {tr('A world model asks how the world changes.')}
            <br />
            {tr('An Experience Model asks how that changes a person—')}
            <br />
            {tr('and how the person changes what happens next.')}
          </p>
          <div>
            <Button to="#lab" arrow>
              {tr('Explore the idea')}
            </Button>
            <Link className="text-link" to="/contribute">
              {tr('Give experience a source')}
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
        <div
          className="model-hero-diagram"
          aria-label={tr(
            "A loop connects the world, an individual's internal state, their actions, and their outcomes",
          )}
        >
          <div className="model-orbit orbit-one" />
          <div className="model-orbit orbit-two" />
          <div className="model-orbit orbit-three" />
          <div className="model-orbit-core">
            <Fingerprint size={43} strokeWidth={1.2} />
            <span>
              {tr('A HUMAN')}
              <br />
              {tr('PERSPECTIVE')}
            </span>
          </div>
          <span className="orbit-node node-world">
            <Eye size={18} />
            {tr('Situation')}
          </span>
          <span className="orbit-node node-action">
            <GitBranch size={18} />
            {tr('Action')}
          </span>
          <span className="orbit-node node-outcome">
            <Sparkles size={18} />
            {tr('Outcome')}
          </span>
          <span className="orbit-node node-state">
            <Layers size={18} />
            {tr('Inner state')}
          </span>
          <span className="orbit-caption">{tr('A CONTINUOUS LOOP OF CHANGE')}</span>
        </div>
      </section>
      <section className="model-intro section light-section">
        <Eyebrow>{tr('EXPERIENCE IS A RELATIONSHIP, NOT A FILE TYPE')}</Eyebrow>
        <div>
          <h2>
            {tr('The hands that tried.')}
            <br />
            {tr('The mind that changed.')}
            <br />
            <span>{tr('The context in between.')}</span>
          </h2>
          <p>
            {tr(
              'A useful experience connects a situation to an action, an outcome, and a particular person’s interpretation. A software fix and a physical skill can share that structure, even when their source data looks completely different.',
            )}
          </p>
        </div>
        <div className="model-principles">
          <article>
            <span>{tr('01')}</span>
            <h3>{tr('Learn from the new.')}</h3>
            <p>
              {tr('Carry a recent human discovery into a system that has never encountered it.')}
            </p>
          </article>
          <article>
            <span>{tr('02')}</span>
            <h3>{tr('Keep the perspective.')}</h3>
            <p>
              {tr(
                'Two people can learn different lessons from the same event. Preserve whose evidence it is.',
              )}
            </p>
          </article>
          <article>
            <span>{tr('03')}</span>
            <h3>{tr('Close the loop.')}</h3>
            <p>
              {tr(
                'Use experience to guide an action, then learn from the outcome and the correction.',
              )}
            </p>
          </article>
        </div>
      </section>
      <section className="experience-lab section" id="lab">
        <div className="section-topline">
          <Eyebrow>
            <span className="live-dot" />
            {tr(' THE EXPERIENCE LAB')}
          </Eyebrow>
          <Pill>{tr('INTERACTIVE CONCEPT · RULE-BASED')}</Pill>
        </div>
        <div className="section-heading">
          <h2>
            {tr('Change the experience.')}
            <br />
            <em>{tr('Watch the next move change.')}</em>
          </h2>
          <p>
            {tr(
              'Choose a situation, change the perspective, and add a human experience. See which information changes the response.',
            )}
          </p>
        </div>
        <div className="lab-scenarios" role="group" aria-label={tr('Lab scenario')}>
          {Object.entries(scenarios).map(([key, item]) => (
            <button
              key={key}
              className={scenario === key ? 'active' : ''}
              onClick={() => pickScenario(key)}
            >
              <item.icon size={18} />
              {tr(item.label)}
              <ArrowUpRight size={15} />
            </button>
          ))}
        </div>
        <div className="lab-layout">
          <div className="lab-inputs">
            <div className="lab-scene">
              <img src={current.image} alt={tr('')} />
              <div>
                <Eyebrow>{tr('01 / SITUATION')}</Eyebrow>
                <h3>{tr(current.title)}</h3>
                <p>{tr(current.observation)}</p>
              </div>
            </div>
            <div className="lab-person">
              <Eyebrow>{tr('02 / INDIVIDUAL PERSPECTIVE')}</Eyebrow>
              <div className="profile-choice">
                {current.profiles.map((person, index) => (
                  <button
                    key={person.name}
                    className={profile === index ? 'active' : ''}
                    onClick={() => pickProfile(index)}
                  >
                    <Avatar name={person.name} color={index ? '#c1c9a9' : '#d5b49a'} />
                    <span>{tr(person.name)}</span>
                    {tr(profile === index && <Check size={15} />)}
                  </button>
                ))}
              </div>
              <p>{tr(current.profiles[profile].note)}</p>
              <label className="range-field">
                <span>
                  {tr('Familiarity')}
                  <strong>
                    {tr(familiarity)}
                    {tr('/100')}
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={tr('Familiarity')}
                  min="0"
                  max="100"
                  value={familiarity}
                  onChange={(event) => setFamiliarity(Number(event.target.value))}
                />
              </label>
              <label className="range-field">
                <span>
                  {tr('Caution / sensitivity')}
                  <strong>
                    {tr(caution)}
                    {tr('/100')}
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={tr('Caution or sensitivity')}
                  min="0"
                  max="100"
                  value={caution}
                  onChange={(event) => setCaution(Number(event.target.value))}
                />
              </label>
              <span className="mini-note">
                {tr('Assigned example values, not inferred human emotions.')}
              </span>
            </div>
          </div>
          <div className="lab-memory">
            <div>
              <Eyebrow>{tr('03 / HUMAN EXPERIENCE')}</Eyebrow>
              <h3>
                {tr('A little context')}
                <br />
                {tr('can change a lot.')}
              </h3>
              <p>{tr('Add or remove a source to see its effect.')}</p>
            </div>
            <div className="memory-cards">
              {current.experiences.map((item) => (
                <button
                  key={item.id}
                  className={memory.includes(item.id) ? 'selected' : ''}
                  onClick={() => toggle(item.id)}
                  aria-pressed={memory.includes(item.id)}
                >
                  <div>
                    <span>{tr(item.kind)}</span>
                    <span>
                      {tr(memory.includes(item.id) ? <Check size={16} /> : <Plus size={16} />)}
                    </span>
                  </div>
                  <h4>{tr(item.title)}</h4>
                  <p>{tr(item.body)}</p>
                  <footer>
                    <Fingerprint size={13} />
                    {tr(item.source)}
                  </footer>
                </button>
              ))}
            </div>
            <div className="memory-count">
              <Layers size={16} />
              <span>
                {tr(
                  memory.length === 1
                    ? '{0} source in this example’s memory'
                    : '{0} sources in this example’s memory',
                  [memory.length],
                )}
              </span>
            </div>
          </div>
          <div
            className={`lab-output ${output.changed ? 'has-experience' : ''}`}
            aria-live="polite"
          >
            <div className="output-heading">
              <Eyebrow>{tr('04 / A POSSIBLE NEXT MOVE')}</Eyebrow>
              <span>{tr(output.changed ? 'WITH EXPERIENCE' : 'BEFORE NEW EXPERIENCE')}</span>
            </div>
            <div className="output-state">
              <span>{tr('WHAT CHANGED INSIDE THE EXAMPLE')}</span>
              <h3>{tr(output.state)}</h3>
            </div>
            <div className="output-action">
              <ArrowUpRight size={30} strokeWidth={1.2} />
              <span>{tr('PROPOSED ACTION')}</span>
              <p>{tr(output.action)}</p>
            </div>
            <div className="output-outcome">
              <span>{tr('POSSIBLE OUTCOME')}</span>
              <p>{tr(output.outcome)}</p>
            </div>
            <div className="output-source">
              <Fingerprint size={16} />
              <span>
                {memory.length
                  ? tr(
                      memory.length === 1
                        ? 'Grounded in {0} selected example.'
                        : 'Grounded in {0} selected examples.',
                      [memory.length],
                    )
                  : tr('No additional experience selected.')}
              </span>
            </div>
          </div>
        </div>
        <div className="lab-footer">
          <p>
            <Info size={15} />
            {tr(
              'A transparent illustration of the research idea, not a trained model or proof of AI feeling.',
            )}
          </p>
          <div>
            <button className="text-btn" onClick={() => pickScenario(scenario)}>
              <RotateCcw size={14} />
              {tr('Reset')}
            </button>
            <button
              className="text-btn"
              onClick={() =>
                downloadJSON(
                  {
                    type: 'rule-based-concept',
                    scenario,
                    profile: current.profiles[profile],
                    inputs: { familiarity, caution },
                    selectedExperience: current.experiences.filter((item) =>
                      memory.includes(item.id),
                    ),
                    output,
                    disclaimer: 'Illustrative rules, not learned predictions or measured emotions.',
                  },
                  'experloom-experience-lab.json',
                )
              }
            >
              <Download size={15} />
              {tr('Export example')}
            </button>
          </div>
        </div>
        <button
          className="lab-logic-toggle"
          aria-expanded={showLogic}
          onClick={() => setShowLogic((value) => !value)}
        >
          {tr(showLogic ? <Minus size={15} /> : <Plus size={15} />)}
          {tr('How this illustration works')}
        </button>
        {tr(
          showLogic && (
            <div className="lab-logic">
              <p>
                {tr(
                  'The controls select transparent, hand-written branches. Familiarity and caution use a threshold of 55; selected experiences enable scenario-specific responses. The API example responds to a new idempotency-key requirement; the grasp example responds to a lower-force support demonstration. Nothing here runs a neural network, infers a real person’s feelings, or estimates a validated probability.',
                )}
              </p>
              <Link to="/about" className="text-link">
                {tr('Read the platform’s direction')}
                <ArrowUpRight size={15} />
              </Link>
            </div>
          ),
        )}
      </section>
      <section className="model-platform-bridge section light-section">
        <div>
          <Eyebrow>{tr('THE PLATFORM MAKES THE RESEARCH POSSIBLE')}</Eyebrow>
          <h2>
            {tr('Better experience.')}
            <br />
            <span>{tr('Better questions for AI.')}</span>
          </h2>
          <p>
            {tr(
              'Experloom is designed to connect the people who create useful experience with the teams that can learn from it—through source-aware contributions, explicit licensing, and shared value.',
            )}
          </p>
          <Button to="/explore" variant="dark" arrow>
            {tr('Explore the exchange')}
          </Button>
        </div>
        <div className="bridge-stack">
          <div>
            <span>{tr('01')}</span>
            <Fingerprint size={22} />
            <strong>{tr('A person and their context')}</strong>
          </div>
          <ArrowRight size={20} />
          <div>
            <span>{tr('02')}</span>
            <Layers size={22} />
            <strong>{tr('A licensed experience')}</strong>
          </div>
          <ArrowRight size={20} />
          <div>
            <span>{tr('03')}</span>
            <Sparkles size={22} />
            <strong>{tr('A new learning opportunity')}</strong>
          </div>
        </div>
      </section>
      <section className="research-note section">
        <Eyebrow>{tr('AMBITION, WITH A CLEAR LINE TO EVIDENCE')}</Eyebrow>
        <h2>
          {tr('A research direction.')}
          <br />
          {tr('A human reason to pursue it.')}
        </h2>
        <p>
          {tr(
            'We want AI to learn more usefully from what people do, discover, and report feeling. Whether a machine has subjective experience is a separate, unresolved question. This platform and its demonstrations do not claim consciousness, a proven new foundation model, or reliable prediction of markets or human behavior.',
          )}
        </p>
        <Link to="/about" className="text-link">
          {tr('The idea behind Experloom')}
          <ArrowUpRight size={17} />
        </Link>
      </section>
    </div>
  )
}
