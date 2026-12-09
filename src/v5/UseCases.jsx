import { tr } from '../locale'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { PageFilm, IndexLabel } from '../story'
import { CaseStudy } from './ExperienceStories'
import { allCases as cases } from './demand'

export default function UseCases() {
  const [audience, setAudience] = useState('All possibilities')
  const shown = cases.filter(
    (item) => audience === 'All possibilities' || item.audience === audience,
  )
  return (
    <div className="use-cases-page edition-three">
      <PageFilm
        eyebrow="THE POSSIBILITIES ARE HUMAN"
        title={
          <>
            {tr('One platform.')}
            <br />
            <em>{tr('A thousand human edges.')}</em>
          </>
        }
        description="Knowledge, skills, professional judgment, and everyday experience. Follow the human contribution into something an AI team could build."
        film="v4-usecases"
        target="#possibilities"
        action="Choose a possibility"
      />
      <section className="use-case-filter" id="possibilities">
        <IndexLabel number="↗">{tr('FIND YOUR REASON TO PARTICIPATE')}</IndexLabel>
        <div role="group" aria-label={tr('Use case audience')}>
          {[
            'All possibilities',
            'Driving AI',
            'Robotics',
            'Speech AI',
            'Wearable AI',
            'Specialist AI',
          ].map((label) => (
            <button
              key={label}
              className={audience === label ? 'active' : ''}
              onClick={() => setAudience(label)}
              aria-pressed={audience === label}
            >
              {tr(label)}
              <ArrowUpRight size={17} />
            </button>
          ))}
        </div>
        <p>
          {tr(shown.length)}
          {tr(' illustrative ')}
          {tr(shown.length === 1 ? 'story' : 'stories')}
          {tr('. Try the interactions. See what the contribution could change.')}
        </p>
      </section>
      {shown.map((item) => (
        <CaseStudy key={item.id} item={item} compact />
      ))}
      <section className="use-case-end">
        <h2>
          {tr('Your use case')}
          <br />
          <em>{tr('could be next.')}</em>
        </h2>
        <p>
          {tr('Tell people what experience your team needs.')}
          <br />
          {tr('Or contribute the thing only you know.')}
        </p>
        <div>
          <Link className="cinema-button" to="/requests">
            {tr('Find or post a request')}
            <ArrowUpRight size={21} />
          </Link>
          <Link className="cinema-text-link" to="/contribute">
            {tr('Share an experience')}
            <ArrowUpRight size={20} />
          </Link>
        </div>
      </section>
    </div>
  )
}
