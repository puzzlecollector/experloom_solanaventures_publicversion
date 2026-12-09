import { MAINNET } from '../network.js'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCheck,
  ClipboardCheck,
  Download,
  FileText,
  LockKeyhole,
  Plus,
  Target,
  Wallet,
} from 'lucide-react'
import { tr } from '../locale'
import { Button, EmptyState, Field, Modal, Pill } from '../components'
import { useStore, money, moneyTotals, sumBy, dateLabel, downloadJSON } from '../store'
import { licenseTypes } from '../data'
import { PageFilm } from '../story'
import { availability, fundingFor, taskDetails, taskStatus } from './model'
import { DemoNotice, MarketNav, TaskSteps } from './Shared'
import CreateTask from './CreateTask'
import TaskDetail, { downloadSubmissionFile } from './TaskDetail'

export default function Company() {
  return (
    <>
      <PageFilm
        eyebrow="FOR AI TEAMS & DATA BUYERS"
        title={
          <>
            {tr('Ask for the data')}
            <br />
            <span>{tr('you cannot find.')}</span>
          </>
        }
        description="Define a real-world data gap. Set a reward in USDC, USDT or SOL. Let people contribute the experience, context, and expertise your model needs."
        film="v4-market"
        target="#company-console"
        action="Build your first collection"
      />
      <div className="app-page market-page">
        <div className="page-container" id="company-console">
          <MarketNav active="companies" />
          <CompanyConsole />
        </div>
      </div>
    </>
  )
}

export function CompanyConsole() {
  const { state, requests, taskAction } = useStore()
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [template, setTemplate] = useState(null)
  const creating = params.get('create') === '1'
  const reviewId = params.get('review')
  const selectedReview = state.applications.find(
    (item) => item.id === reviewId || item.requestId === reviewId,
  )
  const [tab, setTab] = useState('tasks')
  const update = (key, value, hash = window.location.hash) => {
    const next = new URLSearchParams(window.location.search)
    if (value) next.set(key, value)
    else next.delete(key)
    navigate({ search: next.toString(), hash }, { replace: true })
  }
  const own = state.requests
  const companyApplications = state.applications.filter((item) =>
    own.some((task) => task.id === item.requestId),
  )
  const pending = companyApplications.filter((item) => taskStatus(item) === 'Submitted')
  const reserved = sumBy(
    own,
    (item) => fundingFor(state, item).remaining,
    (item) => item.currency,
  )
  const paid = sumBy(
    own,
    (item) => fundingFor(state, item).paid,
    (item) => item.currency,
  )
  const responses = companyApplications.filter((item) =>
    ['Submitted', 'Changes requested', 'Rejected', 'Paid'].includes(taskStatus(item)),
  )
  return (
    <>
      <div className="market-board-heading">
        <div>
          <span className="market-kicker">{tr('THE COMPANY WORKSPACE')}</span>
          <h2>
            {tr('Better data starts')}
            <br />
            <em>{tr('with a clear ask.')}</em>
          </h2>
          <p>
            {tr(
              'Start with a small batch. Fund accepted contributions from your own budget, then expand the collection that works.',
            )}
          </p>
        </div>
        <Button
          variant="dark"
          onClick={() => {
            setTemplate(null)
            update('create', '1')
          }}
        >
          {tr('Post a paid task')}
          <Plus size={19} />
        </Button>
      </div>
      <div className="company-metrics">
        <div>
          <Wallet size={22} />
          <span>{tr(MAINNET ? 'Wallet balance' : 'Available test funds')}</span>
          <strong>{moneyTotals(state.companyWallet.balances)}</strong>
          {!MAINNET && (
            <button
              className="market-text-link"
              onClick={() => taskAction('TASK_COMPANY_CREDIT', { amount: 1000 })}
            >
              {tr('Get test USDC, USDT & SOL')}
              <Plus size={16} />
            </button>
          )}
        </div>
        <div>
          <LockKeyhole size={22} />
          <span>{tr('Reserved for your tasks')}</span>
          <strong>{moneyTotals(reserved)}</strong>
          <p>{tr('Only accepted work releases payment.')}</p>
        </div>
        <div>
          <ClipboardCheck size={22} />
          <span>{tr('Waiting for review')}</span>
          <strong>{pending.length}</strong>
          <button className="market-text-link" onClick={() => setTab('reviews')}>
            {tr('Open the review queue')}
            <ArrowRight size={16} />
          </button>
        </div>
        <div>
          <CheckCheck size={22} />
          <span>{tr('Your task payouts')}</span>
          <strong>{moneyTotals(paid)}</strong>
          <p>{tr('An equal amount reaches contributor earnings.')}</p>
        </div>
      </div>
      <div className="company-workflow">
        <div>
          <span>01</span>
          <strong>{tr('Specify')}</strong>
          <p>{tr('The task, the format, and what acceptance means.')}</p>
        </div>
        <div>
          <span>02</span>
          <strong>{tr('Fund')}</strong>
          <p>{tr('Reward per contribution × the number you need.')}</p>
        </div>
        <div>
          <span>03</span>
          <strong>{tr('Review & pay')}</strong>
          <p>{tr('Accept useful work, request changes, or explain a rejection.')}</p>
        </div>
      </div>
      <div className="market-view-tabs" role="group" aria-label={tr('Company workspace views')}>
        <button
          className={tab === 'tasks' ? 'active' : ''}
          aria-pressed={tab === 'tasks'}
          onClick={() => setTab('tasks')}
        >
          {tr('Your funded tasks')}
          <span>{own.length}</span>
        </button>
        <button
          className={tab === 'reviews' ? 'active' : ''}
          aria-pressed={tab === 'reviews'}
          onClick={() => setTab('reviews')}
        >
          {tr('Review contributions')}
          <span>{pending.length}</span>
        </button>
      </div>
      {tab === 'tasks' ? (
        own.length ? (
          <div className="company-task-list">
            {own.map((item) => {
              const funds = fundingFor(state, item)
              return (
                <article key={item.id}>
                  <div>
                    <Pill>{tr(availability(state, item))}</Pill>
                    <h3>{item.title}</h3>
                    <p>
                      {tr('{0} per contribution × {1} places', [
                        money(item.reward, item.currency),
                        item.slots,
                      ])}
                    </p>
                    <span>
                      {tr('Deadline: ')}
                      {dateLabel(item.deadline)}
                    </span>
                  </div>
                  <dl>
                    <div>
                      <dt>{tr('Reserved')}</dt>
                      <dd>{money(funds.remaining, funds.currency || item.currency)}</dd>
                    </div>
                    <div>
                      <dt>{tr('Accepted')}</dt>
                      <dd>{funds.accepted}</dd>
                    </div>
                  </dl>
                  <div className="company-task-actions">
                    <Button to={`/requests?brief=${item.id}`} variant="dark-outline">
                      {tr('View task')}
                      <ArrowUpRight size={17} />
                    </Button>
                    <button
                      className="market-text-link"
                      onClick={() => taskAction('TASK_TOGGLE', { requestId: item.id })}
                    >
                      {tr(
                        item.closed || !funds.funded
                          ? 'Fund & reopen task'
                          : 'Close & return unused funds',
                      )}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <EmptyState
            icon={Target}
            title={tr('Your first collection can start small.')}
            text="Try five contributions with clear acceptance criteria. You choose the reward and the total budget."
          >
            <Button variant="dark" onClick={() => update('create', '1')}>
              {tr('Create your first task')}
              <Plus size={17} />
            </Button>
          </EmptyState>
        )
      ) : responses.length ? (
        <div className="company-review-list">
          {responses.map((application) => {
            const task = requests.find((item) => item.id === application.requestId)
            if (!task) return null
            return (
              <article key={application.id || application.requestId}>
                <ClipboardCheck size={28} />
                <div>
                  <Pill>{tr(taskStatus(application))}</Pill>
                  <h3>{tr(task.title)}</h3>
                  <p>
                    {tr(task.team)} · {tr('Contributor wallet')}
                  </p>
                  <span>
                    {tr('Revision {0}', [application.revision || 1])} ·{' '}
                    {money(task.reward, task.currency)}
                  </span>
                </div>
                <Button variant="dark-outline" onClick={() => update('review', application.id)}>
                  {tr(
                    taskStatus(application) === 'Submitted' ? 'Review submission' : 'View review',
                  )}
                  <ArrowRight size={17} />
                </Button>
              </article>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={ClipboardCheck}
          title={tr('No submissions to review yet.')}
          text="Try a task as a contributor, then return here to review it from the company side."
        >
          <Button to="/requests#request-board" variant="dark-outline">
            {tr('Try the contributor flow')}
            <ArrowRight size={17} />
          </Button>
        </EmptyState>
      )}
      <section className="company-templates">
        <div className="market-section-heading">
          <div>
            <span className="market-kicker">{tr('START WITH A REAL DATA NEED')}</span>
            <h3>{tr('A useful brief beats a big upload.')}</h3>
          </div>
          <Link className="market-text-link" to="/explore#knowledge-market">
            {tr('Or buy an existing experience')}
            <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="company-template-grid">
          {['req-road', 'req-voice', 'req-expert'].map((id) => {
            const item = requests.find((row) => row.id === id)
            return (
              item && (
                <button
                  key={id}
                  onClick={() => {
                    setTemplate(item)
                    update('create', '1')
                  }}
                >
                  <img src={item.image} alt="" loading="lazy" />
                  <span>{tr(item.category)}</span>
                  <strong>{tr(item.title)}</strong>
                  <span className="market-text-link">
                    {tr('Use this brief as a template')}
                    <Plus size={16} />
                  </span>
                </button>
              )
            )
          })}
        </div>
      </section>
      <DemoNotice />
      {creating && (
        <CreateTask
          template={template}
          onClose={() => update('create', '')}
          onCreated={() => {
            update(
              'create',
              '',
              location.pathname === '/companies' ? '#company-console' : location.hash,
            )
            setTab('tasks')
          }}
        />
      )}
      {reviewId &&
        !creating &&
        (selectedReview &&
        requests.some((item) => item.id === selectedReview.requestId && item.isOwn) ? (
          <ReviewSubmission
            key={selectedReview.id + ':' + selectedReview.revision}
            applicationId={selectedReview.id}
            taskId={selectedReview.requestId}
            onClose={() => update('review', '')}
          />
        ) : (
          <Modal title={tr('No submission to review yet.')} onClose={() => update('review', '')}>
            <p>
              {tr(
                'Try a task as a contributor, then return here to review it from the company side.',
              )}
            </p>
            <Button to={`/requests?brief=${reviewId}`} variant="dark">
              {tr('View task')}
            </Button>
          </Modal>
        ))}
    </>
  )
}

function ReviewSubmission({ taskId, applicationId, onClose }) {
  const { state, requests, taskAction, notify } = useStore()
  const task = taskDetails(requests.find((item) => item.id === taskId))
  const application = state.applications.find((item) => item.id === applicationId)
  const status = taskStatus(application)
  const [decision, setDecision] = useState('accept')
  const [checked, setChecked] = useState(false)
  const [feedback, setFeedback] = useState('')
  const funds = fundingFor(state, task)
  const files =
    application.files ||
    state.listings.find((item) => item.id === application.experienceId)?.files ||
    []
  return (
    <Modal
      title={tr('Review contribution')}
      onClose={onClose}
      wide
      className="market-modal review-task-modal"
    >
      <span className="market-kicker">{tr('CONNECTED COMPANY WALLET')}</span>
      <h3 className="review-task-title">{tr(task.title)}</h3>
      <div className="market-action-row">
        <Pill>{tr(status)}</Pill>
        <Pill>{tr(application.sample ? 'Fictional demo response' : 'Contributor supplied')}</Pill>
      </div>
      <TaskSteps status={status} />
      <div className="task-brief-grid">
        <section>
          <h4>{tr('Submitted experience')}</h4>
          <p className="task-submission-text">{application.note}</p>
          {files.length > 0 && (
            <ul className="submission-files">
              {files.map((file) => (
                <li key={file.id}>
                  <FileText size={18} />
                  <button onClick={() => downloadSubmissionFile(file, notify)}>{file.name}</button>
                  <Download size={17} />
                </li>
              ))}
            </ul>
          )}
          <h4>{tr('Review against the published criteria')}</h4>
          <ul className="task-requirements">
            {task.requirements.map((text, i) => (
              <li key={i}>
                <Check size={16} />
                <span>{tr(text)}</span>
              </li>
            ))}
          </ul>
        </section>
        <aside className="task-terms">
          <LockKeyhole size={24} />
          <dl>
            <div>
              <dt>{tr('Agreed reward')}</dt>
              <dd>{money(task.reward, task.currency)}</dd>
            </div>
            <div>
              <dt>{tr('Funded budget remaining')}</dt>
              <dd>{money(funds.remaining, funds.currency || task.currency)}</dd>
            </div>
            <div>
              <dt>{tr('Permitted use')}</dt>
              <dd>{tr(licenseTypes[task.scope].label)}</dd>
            </div>
            <div>
              <dt>{tr('Submitted')}</dt>
              <dd>{dateLabel(application.submittedAt || application.date)}</dd>
            </div>
          </dl>
          <p>
            {tr(
              'Acceptance releases the fixed reward once. Changes and rejection release no funds.',
            )}
          </p>
        </aside>
      </div>
      {status === 'Submitted' ? (
        <form
          className="task-review-form"
          onSubmit={async (event) => {
            event.preventDefault()
            if (
              await taskAction('TASK_REVIEW', {
                requestId: task.id,
                applicationId: application.id,
                decision,
                checked,
                feedback,
              })
            )
              notify(
                decision === 'accept'
                  ? 'Accepted. The reward was paid to the contributor from the on-chain vault on Solana devnet.'
                  : 'Review saved. No funds were released.',
              )
          }}
        >
          <fieldset>
            <legend>{tr('Your review decision')}</legend>
            {[
              ['accept', 'Accept & release payment'],
              ['revise', 'Request changes'],
              ['reject', 'Reject with feedback'],
            ].map(([value, label]) => (
              <label key={value} className={decision === value ? 'chosen' : ''}>
                <input
                  type="radio"
                  name="review-decision"
                  value={value}
                  checked={decision === value}
                  onChange={() => setDecision(value)}
                />
                <span>{tr(label)}</span>
              </label>
            ))}
          </fieldset>
          <Field
            label={decision === 'accept' ? 'Review note (optional)' : 'Explain your decision'}
            hint={
              decision === 'accept'
                ? 'Useful feedback helps the next contribution.'
                : 'Give specific feedback, with at least 10 characters.'
            }
          >
            <textarea
              rows={3}
              maxLength={3000}
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
            />
          </Field>
          {decision === 'accept' && (
            <label className="market-check">
              <input
                type="checkbox"
                checked={checked}
                onChange={(event) => setChecked(event.target.checked)}
              />
              <span>
                {tr('I reviewed the submission and confirm it meets the published requirements.')}
              </span>
            </label>
          )}
          <Button variant="dark" type="submit">
            {tr(decision === 'accept' ? 'Accept & release {0}' : 'Save review', [
              money(task.reward, task.currency),
            ])}
            <ArrowRight size={18} />
          </Button>
        </form>
      ) : (
        <div className={status === 'Paid' ? 'task-paid' : 'task-feedback'}>
          <CheckCheck size={28} />
          <div>
            <h4>{tr(status === 'Paid' ? 'Reward released. Receipt saved.' : status)}</h4>
            <p>
              {application.feedback ||
                tr('You can return to the contributor view to see this decision.')}
            </p>
            {application.receipt && (
              <div className="market-action-row">
                <Button
                  variant="dark"
                  onClick={() =>
                    downloadJSON(application.receipt, `experloom-${task.id}-receipt.json`)
                  }
                >
                  <Download size={17} />
                  {tr('Download payout receipt')}
                </Button>
                <Button
                  variant="dark-outline"
                  onClick={() =>
                    downloadJSON(
                      {
                        task: task.title,
                        license: task.scope,
                        contribution: application.note,
                        files,
                        synthetic: !!application.sample,
                        network: 'solana:devnet',
                        contributor: application.contributor,
                        signature: application.receipt?.signature,
                      },
                      `experloom-${task.id}-contribution.json`,
                    )
                  }
                >
                  {tr('Download accepted contribution')}
                </Button>
              </div>
            )}
            <Link className="market-text-link" to={`/requests?brief=${task.id}`}>
              {tr('View as contributor')}
              <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      )}
      <DemoNotice />
    </Modal>
  )
}

export function TaskWorkspace() {
  const { state, requests } = useStore()
  const myApplications = state.applications.filter((item) => item.contributor === state.address)
  const [params] = useSearchParams()
  const [view, setView] = useState(() =>
    params.has('create') || params.has('review') ? 'company' : 'contributor',
  )
  const [selected, setSelected] = useState(null)
  return (
    <div className="market-workspace">
      <div className="workspace-heading">
        <div>
          <span className="market-kicker">{tr('YOUR EXPERIENCE AT WORK')}</span>
          <h1>{tr('Tasks. Progress. Rewards.')}</h1>
          <p>{tr('Follow your submissions from the first brief to the final payment receipt.')}</p>
        </div>
        <Button to="/requests#request-board" variant="dark-outline">
          {tr('Find paid tasks')}
          <ArrowRight size={18} />
        </Button>
      </div>
      <div className="market-view-tabs" role="group" aria-label={tr('Task account views')}>
        <button
          className={view === 'contributor' ? 'active' : ''}
          aria-pressed={view === 'contributor'}
          onClick={() => setView('contributor')}
        >
          {tr('My contributions')}
          <span>{myApplications.length}</span>
        </button>
        <button
          className={view === 'company' ? 'active' : ''}
          aria-pressed={view === 'company'}
          onClick={() => setView('company')}
        >
          {tr('Company view')}
        </button>
      </div>
      {view === 'company' ? (
        <CompanyConsole />
      ) : myApplications.length ? (
        <div className="task-progress-list">
          {myApplications.map((app) => {
            const task = requests.find((item) => item.id === app.requestId)
            if (!task) return null
            const status = taskStatus(app)
            return (
              <article key={app.requestId}>
                <div>
                  <Pill>{tr(status)}</Pill>
                  <h3>{tr(task.title)}</h3>
                  <p>{tr(task.team)}</p>
                </div>
                <strong>{money(task.reward, task.currency)}</strong>
                <TaskSteps status={status} />
                {app.feedback && <p className="task-feedback">{app.feedback}</p>}
                <Button variant="dark-outline" onClick={() => setSelected(task.id)}>
                  {tr(status === 'Paid' ? 'View payout receipt' : 'View my progress')}
                  <ArrowRight size={17} />
                </Button>
              </article>
            )
          })}
          <DemoNotice />
        </div>
      ) : (
        <EmptyState
          icon={Target}
          title={tr('Your first paid task is waiting.')}
          text="Find a brief that fits your experience. Join, contribute, and follow its review here."
        >
          <Button to="/requests#request-board" variant="dark">
            {tr('Find paid tasks')}
            <ArrowRight size={18} />
          </Button>
        </EmptyState>
      )}
      {selected && (
        <TaskDetail key={selected} taskId={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  )
}
