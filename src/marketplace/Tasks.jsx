import { useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Clock3,
  Search,
  SlidersHorizontal,
  Target,
  X,
} from 'lucide-react'
import { tr, searchText } from '../locale'
import { useStore, money } from '../store'
import { categories } from '../data'
import { Button, EmptyState, Pill } from '../components'
import { PageFilm } from '../story'
import { availability, fundingFor, taskDetails, taskStatus } from './model'
import { DemoNotice, MarketNav } from './Shared'
import TaskDetail from './TaskDetail'

export default function Tasks() {
  const { state, requests } = useStore()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const search = params.get('q') || ''
  const category = params.get('category') || 'All requests'
  const sort = params.get('sort') || 'recommended'
  const selected = params.get('brief')
  const change = (name, value) => {
    // The address updates before a concurrent route render. Read it here so a
    // quick second filter change cannot restore an already-cleared query.
    const next = new URLSearchParams(window.location.search)
    if (value) next.set(name, value)
    else next.delete(name)
    navigate({ search: next.toString(), hash: window.location.hash }, { replace: true })
  }
  const filtered = useMemo(() => {
    const items = requests.filter(
      (item) =>
        !item.closed &&
        item.status === 'open' &&
        (category === 'All requests' || item.category === category) &&
        searchText([
          item.title,
          item.description,
          item.team,
          item.category,
          item.modality,
        ]).includes(search.toLowerCase().trim()),
    )
    if (sort === 'reward') items.sort((a, b) => b.reward - a.reward)
    if (sort === 'deadline') items.sort((a, b) => a.deadline.localeCompare(b.deadline))
    return items
  }, [requests, category, search, sort])
  return (
    <>
      <PageFilm
        eyebrow="THE PAID EXPERIENCE BOARD"
        title={
          <>
            {tr('Your everyday.')}
            <br />
            <span>{tr('Their missing data.')}</span>
          </>
        }
        description="AI teams and data buyers set a task and a reward in USDC, USDT or SOL. Choose a brief, share the experience, and get paid when your work is accepted."
        film="v4-requests"
        target="#request-board"
        action="Find a task that fits"
      />
      <div className="app-page market-page" id="request-board">
        <div className="page-container">
          <MarketNav active="tasks" />
          <div className="market-board-heading">
            <div>
              <span className="market-kicker">{tr('HUMAN EXPERIENCE. SPECIFIC DEMAND.')}</span>
              <h2>
                {tr('Make your next')}
                <br />
                <em>{tr('experience count.')}</em>
              </h2>
              <p>
                {tr('No need to guess what to upload. Start with what a company is looking for.')}
              </p>
            </div>
            <div className="market-company-callout">
              <Target size={26} />
              <h3>{tr('Need something specific?')}</h3>
              <p>
                {tr(
                  'Start a small collection. Set the criteria, reserve the reward, and review each contribution.',
                )}
              </p>
              <Button to="/companies?create=1" variant="dark">
                {tr('Post a paid task')}
                <ArrowUpRight size={18} />
              </Button>
            </div>
          </div>
          <div className="market-task-process">
            <span>
              <b>01</b>
              {tr('Choose a task')}
            </span>
            <ArrowRight size={18} />
            <span>
              <b>02</b>
              {tr('Submit your experience')}
            </span>
            <ArrowRight size={18} />
            <span>
              <b>03</b>
              {tr('Get accepted. Get paid.')}
            </span>
          </div>
          <div className="market-filters">
            <div className="search-input">
              <Search size={20} />
              <input
                aria-label={tr('Search requests')}
                value={search}
                placeholder={tr('Search driving, voice, skills…')}
                onChange={(event) => change('q', event.target.value)}
              />
              {search && (
                <button
                  className="icon-btn"
                  aria-label={tr('Clear request search')}
                  onClick={() => change('q', '')}
                >
                  <X size={17} />
                </button>
              )}
            </div>
            <label>
              <span>{tr('Category')}</span>
              <select
                aria-label={tr('Request category')}
                value={category}
                onChange={(event) => change('category', event.target.value)}
              >
                <option value="All requests">{tr('All requests')}</option>
                {categories.slice(1).map((item) => (
                  <option key={item} value={item}>
                    {tr(item)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{tr('Sort tasks')}</span>
              <select
                value={sort}
                aria-label={tr('Sort tasks')}
                onChange={(event) => change('sort', event.target.value)}
              >
                <option value="recommended">{tr('Recommended')}</option>
                <option value="reward">{tr('Highest reward')}</option>
                <option value="deadline">{tr('Deadline first')}</option>
              </select>
            </label>
          </div>
          <div className="market-results">
            <strong>
              {tr(filtered.length === 1 ? '{0} task to explore' : '{0} tasks to explore', [
                filtered.length,
              ])}
            </strong>
            <Link to="/workspace/requests">
              {tr('My task progress')}
              <ArrowRight size={17} />
            </Link>
          </div>
          <div className="market-task-list">
            {filtered.map((raw, index) => {
              const item = taskDetails(raw)
              const funds = fundingFor(state, item)
              const app = state.applications.find(
                (row) => row.requestId === item.id && row.contributor === state.address,
              )
              const status = availability(state, item)
              return (
                <article className="market-task-card" key={item.id}>
                  <div className="market-task-image">
                    <img src={item.image} alt="" loading="lazy" />
                    <span>{String(index + 1).padStart(2, '0')}</span>
                  </div>
                  <div className="market-task-main">
                    <div className="market-task-labels">
                      <span>{tr(item.category)}</span>
                      <Pill>
                        {tr(
                          item.syntheticExample ? 'Sample company task' : 'Community devnet task',
                        )}
                      </Pill>
                    </div>
                    <button className="request-card-title" onClick={() => change('brief', item.id)}>
                      <h3>{tr(item.title)}</h3>
                      <ArrowUpRight size={21} />
                    </button>
                    <p>{tr(item.purpose)}</p>
                    <div className="market-task-facts">
                      <span>
                        <Clock3 size={16} />
                        {tr(item.duration)}
                      </span>
                      <span>{tr(item.modality)}</span>
                    </div>
                    <div className="market-task-status">
                      <i className={status === 'Open' ? 'open' : ''} />
                      {tr(status === 'Open' ? 'Budget funded' : status)}
                      <span>·</span>
                      {(() => {
                        const left = Math.max(0, item.slots - item.claimed - funds.accepted)
                        return tr(left === 1 ? '{0} place remaining' : '{0} places remaining', [
                          left,
                        ])
                      })()}
                    </div>
                  </div>
                  <div className="market-task-reward">
                    <strong>{money(item.reward, item.currency)}</strong>
                    <span>{tr('per accepted contribution')}</span>
                    <Button variant="dark-outline" onClick={() => change('brief', item.id)}>
                      {tr(
                        app && taskStatus(app) !== 'Withdrawn' ? 'View my progress' : 'View task',
                      )}
                      <ArrowUpRight size={17} />
                    </Button>
                    {app && <span className="market-progress-label">{tr(taskStatus(app))}</span>}
                  </div>
                </article>
              )
            })}
          </div>
          {!filtered.length && (
            <EmptyState
              icon={SlidersHorizontal}
              title={tr('No tasks match these filters.')}
              text="Try another search or explore a different category."
            >
              <Button variant="dark" onClick={() => setParams({})}>
                {tr('Clear filters')}
              </Button>
            </EmptyState>
          )}
          <DemoNotice />
          <div className="market-bottom-callout">
            <h3>{tr('Already have something worth sharing?')}</h3>
            <p>{tr('You can offer an experience directly and set your own SOL price.')}</p>
            <Button to="/contribute#contribution-studio" variant="dark-outline">
              {tr('Sell an experience')}
              <ArrowRight size={18} />
            </Button>
          </div>
        </div>
      </div>
      {selected &&
        (requests.some((item) => item.id === selected) ? (
          <TaskDetail key={selected} taskId={selected} onClose={() => change('brief', '')} />
        ) : (
          <div className="market-missing" role="status">
            {tr('This task is no longer available.')}
            <button onClick={() => change('brief', '')}>{tr('Dismiss')}</button>
          </div>
        ))}
    </>
  )
}
