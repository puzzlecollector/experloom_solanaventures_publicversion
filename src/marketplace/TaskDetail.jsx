import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCheck,
  Clock3,
  Download,
  FileText,
  LockKeyhole,
  Paperclip,
  Upload,
  X,
} from 'lucide-react'
import { tr } from '../locale'
import { Button, Field, Modal, Pill } from '../components'
import {
  useStore,
  money,
  dateLabel,
  putFile,
  getFile,
  deleteFile,
  downloadBlob,
  downloadJSON,
} from '../store'
import { licenseTypes } from '../data'
import { availability, fundingFor, taskDetails, taskStatus } from './model'
import { DemoNotice, TaskSteps } from './Shared'

export async function downloadSubmissionFile(file, notify) {
  try {
    const stored = await getFile(file.id)
    if (!stored?.blob) throw new Error('missing')
    downloadBlob(stored.blob, file.name)
  } catch {
    notify('The file could not be downloaded. Check your access and try again.', 'error')
  }
}

export default function TaskDetail({ taskId, onClose }) {
  const { state, requests, taskAction, notify } = useStore()
  const raw = requests.find((item) => item.id === taskId)
  const task = raw && taskDetails(raw)
  const application = state.applications.find(
    (item) => item.requestId === taskId && item.contributor === state.address,
  )
  const status = taskStatus(application)
  const [accepted, setAccepted] = useState(false)
  if (!task) return null
  const available = availability(state, task)
  const funds = fundingFor(state, task)
  const joined = application && status !== 'Withdrawn'
  return (
    <Modal
      title={tr('Task brief')}
      onClose={onClose}
      wide
      className="market-modal task-detail-modal"
    >
      <div className="task-cover">
        <img src={task.image} alt="" />
        <div>
          <Pill>{tr(task.synthetic ? 'Example company task' : 'Community task · devnet')}</Pill>
          <h3>{tr(task.title)}</h3>
          <p>{tr(task.team)}</p>
        </div>
      </div>
      <div className="task-detail-summary">
        <div>
          <strong>{money(task.reward, task.currency)}</strong>
          <span>{tr('per accepted contribution')}</span>
        </div>
        <div>
          <Clock3 size={18} />
          <strong>{tr(task.duration)}</strong>
          <span>{tr(task.equipment)}</span>
        </div>
      </div>
      <TaskSteps status={status} />
      <div className="task-brief-grid">
        <section>
          <h4>{tr('What the company needs')}</h4>
          <p>{tr(task.description)}</p>
          <h4>{tr('Why this helps AI')}</h4>
          <p>{tr(task.purpose)}</p>
          <h4>{tr('What an accepted contribution includes')}</h4>
          <ul className="task-requirements">
            {task.requirements.map((item, i) => (
              <li key={i}>
                <Check size={17} />
                <span>{tr(item)}</span>
              </li>
            ))}
          </ul>
        </section>
        <aside className="task-terms">
          <LockKeyhole size={22} />
          <h4>{tr('Know the terms first.')}</h4>
          <dl>
            <div>
              <dt>{tr('Permitted use')}</dt>
              <dd>{tr(licenseTypes[task.scope]?.label)}</dd>
            </div>
            <div>
              <dt>{tr('Format')}</dt>
              <dd>{tr(task.modality)}</dd>
            </div>
            <div>
              <dt>{tr('Submit by')}</dt>
              <dd>{dateLabel(task.deadline)}</dd>
            </div>
            <div>
              <dt>{tr('Review target')}</dt>
              <dd>{tr('Within {0} days', [task.reviewDays])}</dd>
            </div>
            <div>
              <dt>{tr('Funded budget remaining')}</dt>
              <dd>{money(funds.remaining, task.currency)}</dd>
            </div>
          </dl>
          <p>
            {tr(
              'Payment follows acceptance against this brief. Joining does not guarantee acceptance or reserve a place.',
            )}
          </p>
          <p>
            {tr(
              'You keep source attribution. The company receives the specified license; no raw-data resale.',
            )}
          </p>
        </aside>
      </div>
      {application?.feedback && (
        <div className="task-feedback" role="status">
          <strong>{tr(status)}</strong>
          <p>{application.feedback}</p>
        </div>
      )}
      {!joined ? (
        <section className="task-action-area">
          <h4>{tr('This sounds like you?')}</h4>
          {raw.isOwn ? (
            <p className="task-own-note" role="note">
              {tr(
                'This is your own task, so this wallet cannot join it. Sign in with a different wallet to contribute, or review submissions in the company workspace.',
              )}
            </p>
          ) : available === 'Open' ? (
            <>
              <p>
                {tr(
                  'Join with your contributor wallet. Your progress is saved in the shared workspace.',
                )}
              </p>
              <label className="market-check">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(event) => setAccepted(event.target.checked)}
                />
                <span>
                  {tr('I can meet the requirements and agree to the stated use and reward.')}
                </span>
              </label>
              <Button
                variant="dark"
                disabled={!accepted}
                onClick={async () => {
                  if (await taskAction('TASK_JOIN', { requestId: task.id, accepted })) {
                    notify('You joined the task. Add your contribution next.')
                    setAccepted(false)
                  }
                }}
              >
                {tr('Join this task')}
                <ArrowRight size={18} />
              </Button>
            </>
          ) : (
            <p>{tr(available)}</p>
          )}
        </section>
      ) : ['Interested', 'Changes requested'].includes(status) && available === 'Open' ? (
        <SubmissionForm
          key={task.id + application.revision}
          task={task}
          application={application}
        />
      ) : status === 'Submitted' ? (
        <section className="task-action-area">
          <Pill>{tr('Awaiting review')}</Pill>
          <h4>{tr('Your experience is in the review queue.')}</h4>
          <p>
            {tr(
              'Only the account that funded this task can review it. For your own test task, switch back to the AI team wallet to approve, request changes or reject.',
            )}
          </p>
          <p className="task-submission-text">{application.note}</p>
          <div className="market-action-row">
            <Button to="/workspace/requests" variant="dark">
              {tr('Track your contribution')}
              <ArrowRight size={18} />
            </Button>
            <Button
              variant="dark-outline"
              onClick={() => taskAction('TASK_WITHDRAW', { requestId: task.id })}
            >
              {tr('Withdraw submission')}
            </Button>
          </div>
        </section>
      ) : status === 'Paid' ? (
        <section className="task-paid">
          <CheckCheck size={30} />
          <div>
            <Pill>{tr('Accepted · finalized payout')}</Pill>
            <h4>
              {tr('Your experience earned {0}.', [
                money(application.receipt.total, application.receipt.currency || task.currency),
              ])}
            </h4>
            <p>
              {tr(
                'The reward moved from the funded task budget to your Solana devnet wallet. Your verified receipt is saved in your workspace.',
              )}
            </p>
            <div className="market-action-row">
              {application.receipt.explorerUrl && (
                <a
                  className="btn btn-dark-outline"
                  href={application.receipt.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {tr('View transaction')}
                  <ArrowUpRight size={17} />
                </a>
              )}
              <Button
                variant="dark"
                onClick={() =>
                  downloadJSON(application.receipt, `experloom-${task.id}-receipt.json`)
                }
              >
                <Download size={17} />
                {tr('Download payout receipt')}
              </Button>
              <Link className="market-text-link" to="/workspace">
                {tr('View my earnings')}
                <ArrowRight size={17} />
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <section className="task-action-area">
          <Pill>{tr(status)}</Pill>
          <p>
            {tr(
              status === 'Rejected'
                ? 'This contribution was not accepted. No payment was made; the company feedback explains why.'
                : 'This task is no longer accepting submissions. Your saved progress remains in your workspace.',
            )}
          </p>
          {!['Paid', 'Rejected', 'Withdrawn'].includes(status) && (
            <Button
              variant="dark-outline"
              onClick={() => taskAction('TASK_WITHDRAW', { requestId: task.id })}
            >
              {tr('Withdraw submission')}
            </Button>
          )}
        </section>
      )}
      <DemoNotice />
    </Modal>
  )
}

function SubmissionForm({ task, application }) {
  const { taskAction, notify } = useStore()
  const [note, setNote] = useState(application.note || '')
  const [files, setFiles] = useState(
    (application.files || []).filter((file) => file.purpose !== 'submission-manifest'),
  )
  const [accepted, setAccepted] = useState(false)
  const [sample, setSample] = useState(application.sample || false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const alive = useRef(true)
  const temporary = useRef(new Set())
  const input = useRef(null)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      for (const id of temporary.current) deleteFile(id).catch(() => {})
    }
  }, [])
  const upload = async (event) => {
    const incoming = Array.from(event.target.files || [])
    event.target.value = ''
    if (pending.current || !incoming.length) return
    if (
      files.length + incoming.length > 5 ||
      incoming.some((file) => file.size > 25 * 1024 * 1024) ||
      [...files, ...incoming].reduce((sum, file) => sum + file.size, 0) > 50 * 1024 * 1024
    ) {
      setError('Use up to five files, 25 MB per file and 50 MB in total.')
      return
    }
    pending.current = true
    setBusy(true)
    setError('')
    const added = []
    try {
      for (const file of incoming) {
        const metadata = await putFile(file)
        if (!alive.current) {
          await deleteFile(metadata.id)
          continue
        }
        temporary.current.add(metadata.id)
        added.push(metadata)
      }
      if (alive.current) setFiles((previous) => [...previous, ...added])
    } catch {
      if (alive.current) {
        setFiles((previous) => [...previous, ...added])
        setError('Could not upload every file to IPFS. Please try again.')
      }
    } finally {
      pending.current = false
      if (alive.current) setBusy(false)
    }
  }
  const submit = async (event) => {
    event.preventDefault()
    if (pending.current) return
    if (note.trim().length < 40 || !accepted) {
      setError('Add at least 40 characters of context and confirm your rights.')
      return
    }
    pending.current = true
    setBusy(true)
    try {
      if (await taskAction('TASK_SUBMIT', { requestId: task.id, note, files, accepted, sample })) {
        temporary.current.clear()
        notify('Submission saved in the shared workspace for company review.')
      }
    } finally {
      pending.current = false
      if (alive.current) setBusy(false)
    }
  }
  return (
    <form className="task-submission-form" onSubmit={submit} noValidate>
      <div className="market-section-heading">
        <div>
          <span className="market-kicker">{tr('YOUR CONTRIBUTION')}</span>
          <h4>
            {tr(
              application.status === 'Changes requested'
                ? 'Update your submission.'
                : 'Show the useful part.',
            )}
          </h4>
        </div>
        <button
          className="market-text-link"
          type="button"
          onClick={() => {
            setNote(
              tr(
                'Example submission: I documented the situation, the action I took, and the result. The unexpected detail changed my decision. This is fictional demonstration text for testing the review and payment flow, not collected human training data.',
              ),
            )
            setSample(true)
            setError('')
          }}
        >
          {tr('Try an example response')}
        </button>
      </div>
      {sample && <Pill>{tr('Fictional demo response')}</Pill>}
      <Field
        label="Your experience and context"
        hint="Explain the situation, your action, the outcome, and what you learned."
        error={error}
      >
        <textarea
          rows={5}
          maxLength={12000}
          value={note}
          onChange={(event) => {
            setNote(event.target.value)
            setError('')
          }}
          placeholder={tr('What happened, what did you do, and what changed?')}
        />
      </Field>
      <div className="task-upload">
        <Paperclip size={24} />
        <div>
          <strong>{tr('Add your source files')}</strong>
          <p>
            {tr(
              'Video, audio, images, documents, or structured data. Up to five files; 25 MB each, 50 MB total.',
            )}
          </p>
        </div>
        <Button variant="dark-outline" disabled={busy} onClick={() => input.current?.click()}>
          <Upload size={17} />
          {tr(busy ? 'Saving files…' : 'Choose files')}
        </Button>
        <input
          ref={input}
          type="file"
          multiple
          onChange={upload}
          aria-label={tr('Submission files')}
        />
      </div>
      {files.length > 0 && (
        <ul className="submission-files">
          {files.map((file) => (
            <li key={file.id}>
              <FileText size={19} />
              <button type="button" onClick={() => downloadSubmissionFile(file, notify)}>
                {file.name}
              </button>
              <span>{Math.max(1, Math.ceil(file.size / 1024))} KB</span>
              <button
                className="icon-btn"
                type="button"
                aria-label={tr('Remove file: {0}', [file.name])}
                onClick={async () => {
                  if (temporary.current.has(file.id)) {
                    try {
                      await deleteFile(file.id)
                      temporary.current.delete(file.id)
                    } catch {
                      notify('Could not remove the file. Please try again.', 'error')
                      return
                    }
                  }
                  setFiles((previous) => previous.filter((item) => item.id !== file.id))
                }}
              >
                <X size={17} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="market-check">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(event) => setAccepted(event.target.checked)}
        />
        <span>
          {tr(
            'I have the right to share this material, have removed private information, and accept this task’s permitted use.',
          )}
        </span>
      </label>
      <div className="market-action-row">
        <Button type="submit" variant="dark" disabled={busy}>
          {tr(
            application.status === 'Changes requested'
              ? 'Resubmit for review'
              : 'Submit for review',
          )}
          <ArrowRight size={18} />
        </Button>
        <Button
          variant="dark-outline"
          disabled={busy}
          onClick={() => taskAction('TASK_WITHDRAW', { requestId: task.id })}
        >
          {tr('Leave this task')}
        </Button>
      </div>
      <p className="market-small">
        {tr(
          'Submission files are encrypted on IPFS and available to the contributor and the task owner. They are not automatically listed for sale.',
        )}
      </p>
    </form>
  )
}
