import { tr, searchText } from '../locale'
import { randomId } from '../crypto'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Plus,
  Clock3,
  Users,
  Check,
  Search,
  Sparkles,
  Target,
  CircleDollarSign,
  FileText,
  CalendarDays,
  X,
  BriefcaseBusiness,
} from 'lucide-react'
import { useStore, money, dateLabel } from '../store'
import { categories } from '../data'
import { Button, Eyebrow, Pill, Modal, Field, EmptyState } from '../components'
import { PageFilm } from '../story'

export default function Requests() {
  const { state, requests, dispatch, notify } = useStore()
  const [category, setCategory] = useState('All requests')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const [creating, setCreating] = useState(false)
  const [interest, setInterest] = useState('')
  const [interestError, setInterestError] = useState('')
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const briefId = params.get('brief')
  useEffect(() => {
    if (briefId) {
      const brief = requests.find((item) => item.id === briefId && !item.closed)
      if (brief) {
        setSelected(brief)
        setInterest('')
        setInterestError('')
      }
    }
  }, [briefId, requests])
  const closeBrief = () => {
    setSelected(null)
    if (briefId) {
      const next = new URLSearchParams(params)
      next.delete('brief')
      setParams(next, { replace: true })
    }
  }
  const filtered = useMemo(
    () =>
      requests.filter(
        (item) =>
          !item.closed &&
          (category === 'All requests' || item.category === category) &&
          searchText([item.title, item.description, item.category]).includes(search.toLowerCase()),
      ),
    [requests, category, search],
  )
  const application = selected && state.applications.find((item) => item.requestId === selected.id)
  const openRequest = (item) => {
    setSelected(item)
    setInterest('')
    setInterestError('')
  }
  const apply = () => {
    if (interest.trim().length < 20) {
      setInterestError('Tell us a little more—at least 20 characters.')
      return
    }
    dispatch({
      type: 'APPLY',
      payload: {
        requestId: selected.id,
        note: interest.trim(),
        status: 'Interested',
        date: new Date().toISOString(),
      },
    })
    notify('Interest saved in your workspace. No message was sent to an outside team.')
  }
  return (
    <>
      <PageFilm
        eyebrow="THE OPEN KNOWLEDGE BRIEFS"
        title={
          <>
            {tr('Someone needs')}
            <br />
            <span>{tr('what you know.')}</span>
          </>
        }
        description="A driving clip. A familiar task. Your own voice. Find the experience an AI team needs, understand the terms, and choose what to share. Example briefs and rewards in this preview."
        film="v4-requests"
        target="#request-board"
        action="Find your next contribution"
      />
      <div className="app-page requests-page requests-v2" id="request-board">
        <div className="page-container">
          <div className="page-breadcrumb">
            <Link to="/">{tr('Experloom')}</Link>
            <span>{tr('/')}</span>
            <span>{tr('Open requests')}</span>
          </div>
          <div className="request-page-heading">
            <div>
              <Eyebrow dot>{tr('A LITTLE DIRECTION FOR YOUR NEXT CONTRIBUTION')}</Eyebrow>
              <h2>
                {tr('Someone needs')}
                <br />
                <em>{tr('what you know.')}</em>
              </h2>
              <p>
                {tr('Find a question you can answer through experience.')}
                <br />
                {tr('A clear brief. A useful contribution. A shared next step.')}
              </p>
            </div>
            <div className="request-post-card">
              <span>
                <Target size={24} />
              </span>
              <h3>
                {tr('Building something?')}
                <br />
                {tr('Ask a human.')}
              </h3>
              <p>{tr('Describe the experience your team needs.')}</p>
              <Button variant="dark" onClick={() => setCreating(true)}>
                {tr('Post a request')}
                <Plus size={16} />
              </Button>
            </div>
          </div>
          <div className="request-process-strip">
            <span>
              <span>{tr('01')}</span>
              {tr('Find your brief')}
            </span>
            <ArrowRight size={16} />
            <span>
              <span>{tr('02')}</span>
              {tr('Share your experience')}
            </span>
            <ArrowRight size={16} />
            <span>
              <span>{tr('03')}</span>
              {tr('Help build what’s next')}
            </span>
          </div>
          <div className="requests-filter">
            <div className="search-input">
              <Search size={19} />
              <input
                aria-label={tr('Search requests')}
                placeholder={tr('Search open requests')}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {tr(
                search && (
                  <button
                    className="icon-btn"
                    aria-label={tr('Clear request search')}
                    onClick={() => setSearch('')}
                  >
                    <X size={16} />
                  </button>
                ),
              )}
            </div>
            <select
              aria-label={tr('Request category')}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value={'All requests'}>{tr('All requests')}</option>
              {categories.slice(1).map((item) => (
                <option key={item} value={item}>
                  {tr(item)}
                </option>
              ))}
            </select>
          </div>
          <div className="results-toolbar">
            <span>
              <strong>
                {tr(filtered.length)}
                {tr(' open request')}
                {tr(filtered.length !== 1 ? 's' : '')}
              </strong>
              {tr(' ')}
              {tr('· find your fit')}
            </span>
            <span className="subdued">
              {tr('Illustrative briefs and locally created requests')}
            </span>
          </div>
          {tr(
            filtered.length ? (
              <div className="request-grid">
                {filtered.map((item) => (
                  <article className="request-card" key={item.id}>
                    <div className="request-card-image">
                      <img src={item.image} alt={tr('')} loading="lazy" />
                      <Pill>{tr(item.isOwn ? 'Your request' : 'Example brief')}</Pill>
                    </div>
                    <div className="request-card-content">
                      <Eyebrow>{tr(item.category)}</Eyebrow>
                      <button className="request-card-title" onClick={() => openRequest(item)}>
                        <h2>{tr(item.title)}</h2>
                        <ArrowUpRight size={20} />
                      </button>
                      <p>{tr(item.description)}</p>
                      <div className="request-card-meta">
                        <span>
                          <VideoIcon />
                          {tr(item.modality)}
                        </span>
                        <span>
                          <Clock3 size={14} />
                          {tr('Deadline: ')}
                          {dateLabel(item.deadline)}
                        </span>
                      </div>
                      <div className="request-progress">
                        <span
                          style={{ width: `${Math.min(100, (item.claimed / item.slots) * 100)}%` }}
                        />
                      </div>
                      <div className="request-card-bottom">
                        <div>
                          <strong>{tr(money(item.reward))}</strong>
                          <span>{tr('per accepted experience')}</span>
                        </div>
                        <button
                          className="circle-button"
                          aria-label={tr('View request: {0}', [item.title])}
                          onClick={() => openRequest(item)}
                        >
                          <ArrowUpRight size={20} />
                        </button>
                      </div>
                      {tr(
                        state.applications.some((app) => app.requestId === item.id) && (
                          <div className="request-applied">
                            <Check size={13} />
                            {tr('In your workspace')}
                          </div>
                        ),
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Search}
                title={tr('No matching requests yet.')}
                text="Try another category, or create a brief for the experience you need."
              >
                <Button
                  onClick={() => {
                    setSearch('')
                    setCategory('All requests')
                  }}
                >
                  {tr('Clear filters')}
                  <X size={15} />
                </Button>
              </EmptyState>
            ),
          )}
          <div className="sample-notice">
            <Sparkles size={17} />
            <span>
              {tr(
                'Example rewards, deadlines, and availability are illustrative. Interest and submissions stay in this browser; no external research team is contacted.',
              )}
            </span>
          </div>
          <div className="request-bottom-copy">
            <Eyebrow>{tr('EVERYDAY DOESN’T MEAN ORDINARY')}</Eyebrow>
            <h2>
              {tr('You notice things')}
              <br />
              {tr('a dataset doesn’t.')}
            </h2>
            <p>
              {tr('The route you choose. The moment you change your mind.')}
              <br />
              {tr('The small correction that makes a task work.')}
            </p>
            <Button to="/contribute" variant="dark-outline" arrow>
              {tr('Share an experience')}
            </Button>
          </div>
        </div>
        {tr(
          selected && (
            <Modal title={tr('A brief for your experience')} onClose={closeBrief} wide>
              <div className="request-detail">
                <img src={selected.image} alt={tr('')} />
                <div>
                  <Eyebrow>{tr(selected.team)}</Eyebrow>
                  <h3>{tr(selected.title)}</h3>
                  <div className="request-detail-stats">
                    <div>
                      <strong>{tr(money(selected.reward))}</strong>
                      <span>{tr('per accepted experience')}</span>
                    </div>
                    <div>
                      <strong>{tr(selected.slots - selected.claimed)}</strong>
                      <span>{tr('example places left')}</span>
                    </div>
                    <div>
                      <strong>{tr(money(selected.budget))}</strong>
                      <span>{tr('total example budget')}</span>
                    </div>
                  </div>
                  <p>{tr(selected.description)}</p>
                  <h4>{tr('A useful contribution includes')}</h4>
                  <ul className="contents-list">
                    {selected.requirements.map((item) => (
                      <li key={item}>
                        <Check size={16} />
                        {tr(item)}
                      </li>
                    ))}
                  </ul>
                  <div className="request-deadline">
                    <CalendarDays size={16} />
                    {tr('Deadline: ')}
                    {tr(dateLabel(selected.deadline))}
                    {tr(' · ')}
                    {tr(selected.modality)}
                  </div>
                  {tr(
                    selected.isOwn ? (
                      <>
                        <div className="source-note">
                          <BriefcaseBusiness size={22} />
                          <p>
                            {tr(
                              'This is your locally created request. Manage its availability from your workspace.',
                            )}
                          </p>
                        </div>
                        <Button to="/workspace/requests" variant="dark" arrow>
                          {tr('Manage my requests')}
                        </Button>
                      </>
                    ) : (
                      <>
                        {tr(
                          application ? (
                            <div className="application-status">
                              <Check size={19} />
                              <div>
                                <strong>
                                  {tr(
                                    application.status === 'Interested'
                                      ? 'Your interest is saved.'
                                      : 'Your experience is linked.',
                                  )}
                                </strong>
                                <p>{tr(application.note)}</p>
                              </div>
                              <button
                                className="text-btn"
                                onClick={() => {
                                  dispatch({ type: 'WITHDRAW', payload: selected.id })
                                  notify('Local interest withdrawn')
                                }}
                              >
                                {tr('Withdraw')}
                              </button>
                            </div>
                          ) : (
                            <div className="interest-form">
                              <Field label="How does your experience fit?" error={interestError}>
                                <textarea
                                  rows={3}
                                  maxLength={1500}
                                  value={interest}
                                  onChange={(event) => {
                                    setInterest(event.target.value)
                                    setInterestError('')
                                  }}
                                  placeholder={tr('I can share how I…')}
                                />
                              </Field>
                              <Button variant="dark-outline" onClick={apply}>
                                {tr('Save my interest')}
                                <Plus size={15} />
                              </Button>
                            </div>
                          ),
                        )}
                        <Button
                          className="full-width"
                          onClick={() => {
                            const id = selected.id
                            setSelected(null)
                            navigate(`/contribute?request=${id}#contribution-studio`)
                          }}
                        >
                          {tr('Contribute to this request')}
                          <ArrowRight size={17} />
                        </Button>
                        <p className="mini-note">
                          {tr(
                            'This preview saves your response locally. It does not send an application or reserve real funds.',
                          )}
                        </p>
                      </>
                    ),
                  )}
                </div>
              </div>
            </Modal>
          ),
        )}
        {tr(creating && <CreateRequest onClose={() => setCreating(false)} />)}
      </div>
    </>
  )
}

function VideoIcon() {
  return <FileText size={14} />
}

function CreateRequest({ onClose }) {
  const { state, dispatch, notify } = useStore()
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Technology',
    team: state.profile.organization || '',
    reward: '25',
    slots: '20',
    deadline: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    modality: 'Video + reflection',
    requirements: '',
  })
  const [errors, setErrors] = useState({})
  const set = (name, value) => {
    setForm((previous) => ({ ...previous, [name]: value }))
    setErrors((previous) => ({ ...previous, [name]: null }))
  }
  function submit(event) {
    event.preventDefault()
    const next = {}
    if (form.title.trim().length < 8)
      next.title = 'Use at least 8 characters to describe your request.'
    if (form.description.trim().length < 40)
      next.description = 'Describe the experience you need in at least 40 characters.'
    if (!form.team.trim()) next.team = 'Add a team or project name.'
    if (Number(form.reward) < 1 || Number(form.reward) > 10000)
      next.reward = 'Choose a reward between 1 and 10,000 LIVD.'
    if (
      Number(form.slots) < 1 ||
      Number(form.slots) > 10000 ||
      !Number.isInteger(Number(form.slots))
    )
      next.slots = 'Choose 1–10,000 places.'
    if (!form.deadline || new Date(form.deadline + 'T23:59:59') < new Date())
      next.deadline = 'Choose today or a future date.'
    if (!form.requirements.trim()) next.requirements = 'Add at least one requirement.'
    setErrors(next)
    if (Object.keys(next).length) return
    const pictures = {
      Technology: 'developer',
      Robotics: 'robotics',
      'Everyday life': 'city',
      'Craft & skills': 'craft',
      'Human behavior': 'conversation',
      'Professional insight': 'kitchen',
    }
    const item = {
      ...form,
      id: 'req-' + randomId().slice(0, 10),
      title: form.title.trim(),
      description: form.description.trim(),
      team: form.team.trim(),
      reward: Number(form.reward),
      slots: Number(form.slots),
      budget: Number(form.reward) * Number(form.slots),
      claimed: 0,
      requirements: form.requirements
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      image: `/media/${pictures[form.category]}.webp`,
      isOwn: true,
      createdAt: new Date().toISOString(),
      closed: false,
    }
    dispatch({ type: 'REQUEST', payload: item })
    notify('Request added to your local exchange')
    onClose()
  }
  return (
    <Modal title={tr('Put your question out there.')} onClose={onClose} wide>
      <p className="modal-description">
        {tr('A specific request helps the right person recognize what they can contribute.')}
      </p>
      <form onSubmit={submit} noValidate className="create-request-form">
        <Field label="Request title" error={errors.title}>
          <input
            value={form.title}
            maxLength={100}
            onChange={(e) => set('title', e.target.value)}
            placeholder={tr('Show us how you…')}
          />
        </Field>
        <div className="form-two-columns">
          <Field label="Team or project" error={errors.team}>
            <input
              value={form.team}
              maxLength={80}
              onChange={(e) => set('team', e.target.value)}
              placeholder={tr('Your research team')}
            />
          </Field>
          <Field label="Category">
            <select value={form.category} onChange={(e) => set('category', e.target.value)}>
              {categories.slice(1).map((category) => (
                <option key={category} value={category}>
                  {tr(category)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="The experience you need" error={errors.description}>
          <textarea
            value={form.description}
            rows={4}
            maxLength={3000}
            onChange={(e) => set('description', e.target.value)}
            placeholder={tr(
              'Describe the task, context, and what would make the contribution useful.',
            )}
          />
        </Field>
        <div className="form-two-columns">
          <Field label="Reward per accepted experience (LIVD)" error={errors.reward}>
            <input
              type="number"
              min="1"
              max="10000"
              value={form.reward}
              onChange={(e) => set('reward', e.target.value)}
            />
          </Field>
          <Field label="Number of places" error={errors.slots}>
            <input
              type="number"
              min="1"
              max="10000"
              value={form.slots}
              onChange={(e) => set('slots', e.target.value)}
            />
          </Field>
        </div>
        <div className="form-two-columns">
          <Field label="Deadline" error={errors.deadline}>
            <input
              type="date"
              value={form.deadline}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) => set('deadline', e.target.value)}
            />
          </Field>
          <Field label="Preferred format">
            <select value={form.modality} onChange={(e) => set('modality', e.target.value)}>
              {[
                'Video + reflection',
                'Screen + narration',
                'Audio + observations',
                'Text + examples',
                'Images + annotations',
                'Sensor data + context',
                'Any useful format',
              ].map((item) => (
                <option key={item} value={item}>
                  {tr(item)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field
          label="What contributors should include"
          hint="One requirement per line."
          error={errors.requirements}
        >
          <textarea
            value={form.requirements}
            rows={3}
            maxLength={1500}
            onChange={(e) => set('requirements', e.target.value)}
            placeholder={tr(
              'Explain your decisions as you go.\\nUse only materials you have permission to share.',
            )}
          />
        </Field>
        <div className="request-budget">
          <span>{tr('Total example budget')}</span>
          <strong>{tr(money((Number(form.reward) || 0) * (Number(form.slots) || 0)))}</strong>
        </div>
        <p className="mini-note">
          {tr(
            'No budget is reserved and no payment is made. This request is created only in your local browser.',
          )}
        </p>
        <Button type="submit" className="full-width">
          {tr('Publish local request')}
          <Plus size={16} />
        </Button>
      </form>
    </Modal>
  )
}
