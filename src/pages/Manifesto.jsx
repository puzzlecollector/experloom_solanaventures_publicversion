import { tr } from '../locale'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ArrowRight,
  Fingerprint,
  BookOpen,
  Braces,
  Hand,
  Users,
  Network,
  Wallet,
  Check,
} from 'lucide-react'
import { PageFilm, Scene, Film, IndexLabel, ChapterRail, Reveal, range, mix } from '../story'

const beliefs = [
  {
    label: 'THE HUMAN SOURCE',
    title: (
      <>
        {tr('Intelligence starts')}
        <br />
        {tr('with a person.')}
      </>
    ),
    text: 'A lawyer’s judgment. A developer’s discovery. A correction made by hand. The knowledge that moves us forward is still being made, every day.',
    film: 'v4-belief-source',
    sample: 'A difficult judgment. Years of practice. One useful insight.',
    icon: BookOpen,
  },
  {
    label: 'THE MISSING RELATIONSHIP',
    title: (
      <>
        {tr('You create the insight.')}
        <br />
        {tr('You deserve its value.')}
      </>
    ),
    text: 'AI training can separate useful knowledge from the person who created it. We want a direct exchange: a contributor sets the terms, a buyer pays, and the source stays visible.',
    film: 'v4-belief-value',
    sample: 'Human source → defined rights → SOL or USDC payment',
    icon: Wallet,
  },
  {
    label: 'THE SHARED FUTURE',
    title: (
      <>
        {tr('A world of knowledge.')}
        <br />
        {tr('Owned by its people.')}
      </>
    ),
    text: 'Shared ownership records and portable content references should let contributors and AI teams participate beyond a single marketplace. That is the protocol we intend to build.',
    film: 'v4-belief-open',
    sample: 'Portable records. Open participation. Human ownership.',
    icon: Network,
  },
]

function Beliefs() {
  return (
    <Scene
      id="our-conviction"
      name="The case for human ownership"
      className="belief-scene"
      travel={270}
    >
      {({ progress, seek, reduced, compact }) => {
        const index = Math.min(2, Math.floor(progress * 3))
        return (
          <>
            <div className="scene-topline">
              <IndexLabel number="01" light>
                {tr('THE COMMON INTELLIGENCE VISION')}
              </IndexLabel>
              <span>{tr('THREE CONVICTIONS / ONE EXCHANGE')}</span>
            </div>
            {tr(
              compact ? (
                <div className="touch-beliefs">
                  {beliefs.map((belief, i) => (
                    <article className="touch-belief" key={belief.label}>
                      <div className="touch-belief-film">
                        <Film name={belief.film} progress={range(progress, i / 3, (i + 1) / 3)} />
                        <span>
                          {tr('0')}
                          {tr(i + 1)}
                          {tr(' / HUMAN INTELLIGENCE')}
                        </span>
                        <div>
                          <belief.icon size={24} />
                          <p>{tr(belief.sample)}</p>
                        </div>
                      </div>
                      <Reveal className="touch-belief-copy">
                        <span>{tr(belief.label)}</span>
                        <h2>{tr(belief.title)}</h2>
                        <p>{tr(belief.text)}</p>
                        <Link
                          className="story-text-link"
                          to={i === 2 ? '/protocol' : '/contribute'}
                        >
                          {tr(i === 2 ? 'Follow the protocol' : 'Give your knowledge a source')}
                          <ArrowUpRight size={17} />
                        </Link>
                      </Reveal>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="belief-stage">
                  <div className="belief-copy">
                    {beliefs.map((belief, i) => (
                      <div
                        key={belief.label}
                        className={`belief-statement ${i === index ? 'active' : ''}`}
                        inert={!reduced && i !== index}
                        aria-hidden={!reduced && i !== index}
                      >
                        <span>{tr(belief.label)}</span>
                        <h2>{tr(belief.title)}</h2>
                        <p>{tr(belief.text)}</p>
                        <Link
                          className="story-text-link"
                          to={i === 2 ? '/protocol' : '/contribute'}
                        >
                          {tr(i === 2 ? 'Follow the protocol' : 'Give your knowledge a source')}
                          <ArrowUpRight size={16} />
                        </Link>
                      </div>
                    ))}
                  </div>
                  <div className="belief-films">
                    {beliefs.map((belief, i) => (
                      <div key={belief.label} className={i === index ? 'active' : ''}>
                        <Film name={belief.film} progress={range(progress, i / 3, (i + 1) / 3)} />
                        <div className="belief-film-overlay" />
                        <span className="belief-film-index">
                          {tr('0')}
                          {tr(i + 1)}
                          {tr(' / HUMAN INTELLIGENCE')}
                        </span>
                        <div className="belief-film-caption">
                          <belief.icon size={26} strokeWidth={1.2} />
                          <p>{tr(belief.sample)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ),
            )}
            {tr(
              !compact && (
                <ChapterRail
                  labels={['Recognize the source', 'Return the value', 'Open the exchange']}
                  progress={progress}
                  onJump={seek}
                />
              ),
            )}
          </>
        )
      }}
    </Scene>
  )
}

function Perspectives() {
  const people = [
    {
      name: 'THE DEVELOPER',
      title: 'It worked after the docs stopped helping.',
      body: 'Fresh tool knowledge, captured in the moment someone discovers it.',
      film: 'v4-about-knowledge',
      tag: 'KNOWLEDGE + ACTION',
      icon: Braces,
    },
    {
      name: 'THE PRACTITIONER',
      title: 'The correction is part of the skill.',
      body: 'Demonstrations that include mistakes, judgment, and recovery.',
      film: 'v4-about-skill',
      tag: 'MOVEMENT + CONTEXT',
      icon: Hand,
    },
    {
      name: 'THE EVERYDAY HUMAN',
      title: 'The same place feels different to me.',
      body: 'Individual perspectives that show why people respond differently.',
      film: 'v4-about-perspective',
      tag: 'PERCEPTION + FEELING',
      icon: Users,
    },
  ]
  return (
    <section className="manifesto-perspectives">
      <Reveal className="manifesto-perspectives-title">
        <IndexLabel number="02">{tr('KNOWLEDGE IS BIGGER THAN A JOB TITLE')}</IndexLabel>
        <h2>
          {tr('Something only')}
          <br />
          <span>{tr('you can bring.')}</span>
        </h2>
        <p>
          {tr(
            'Professionals, builders, patients, parents, players, explorers. Useful experience can come from anyone. Demand depends on the buyer’s task.',
          )}
        </p>
      </Reveal>
      <div className="perspective-editorials">
        {people.map((person, index) => (
          <Reveal className="perspective-editorial" key={person.name}>
            <div className="perspective-editorial-film">
              <Film name={person.film} label={person.tag} />
              <span>
                {tr('0')}
                {tr(index + 1)}
              </span>
            </div>
            <div>
              <span>{tr(person.name)}</span>
              <h3>{tr(person.title)}</h3>
              <p>{tr(person.body)}</p>
              <Link
                to={`/explore?category=${encodeURIComponent(index === 0 ? 'Technology' : index === 1 ? 'Robotics' : 'Human behavior')}`}
              >
                {tr('See the possibilities')}
                <ArrowUpRight size={15} />
              </Link>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

export default function Manifesto() {
  return (
    <div className="manifesto-page">
      <PageFilm
        eyebrow="WHY EXPERLOOM EXISTS"
        title={
          <>
            {tr('Human intelligence.')}
            <br />
            <span>{tr('Human ownership.')}</span>
          </>
        }
        description="The people creating the world’s knowledge should have a direct place in its AI economy."
        film="v4-about"
        target="#our-conviction"
        action="Read the idea in motion"
      />
      <Beliefs />
      <Perspectives />
      <section className="manifesto-research">
        <Film name="v4-about-research" />
        <div className="manifesto-research-shade" />
        <Reveal>
          <IndexLabel number="03" light>
            {tr('THE LONGER HORIZON')}
          </IndexLabel>
          <h2>
            {tr('AI that learns')}
            <br />
            {tr('from ')}
            <span>{tr('lived experience.')}</span>
          </h2>
          <p>
            {tr(
              'What changed in the world? What changed in a person? What did they do next? An Experience Model could learn the relationship between all three.',
            )}
          </p>
          <Link className="story-button" to="/experience-model">
            {tr('Explore the research vision')}
            <ArrowUpRight size={18} />
          </Link>
          <span className="manifesto-research-note">
            {tr('RESEARCH DIRECTION / THE INTERACTIVE LAB IS A CONCEPT DEMONSTRATION')}
          </span>
        </Reveal>
      </section>
      <section className="manifesto-invitation">
        <IndexLabel number="↗">{tr('YOUR NEXT MOVE')}</IndexLabel>
        <h2>
          {tr('You lived it.')}
          <br />
          {tr('Let it move us forward.')}
        </h2>
        <div>
          <Link className="story-button ink-button" to="/contribute">
            {tr('Share what you know')}
            <ArrowUpRight size={18} />
          </Link>
          <Link className="story-text-link dark-link" to="/requests">
            {tr('Find a request for your experience')}
            <ArrowRight size={17} />
          </Link>
        </div>
      </section>
    </div>
  )
}
