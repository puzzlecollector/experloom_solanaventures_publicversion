import { MAINNET } from '../network.js'
import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, LockKeyhole, Plus } from 'lucide-react'
import { tr } from '../locale'
import { randomId } from '../crypto'
import { categories, licenseTypes } from '../data'
import { Button, Field, Modal } from '../components'
import { useStore, money } from '../store'
import { roundLIVD, taskDetails, validateTask } from './model'
import { DemoNotice } from './Shared'

const images = {
  'Driving data': '/media/story/v4-driving.webp',
  'Speech & language': '/media/story/v4-voices.webp',
  'Everyday life': '/media/story/v4-wearable.webp',
  Robotics: '/media/story/v4-tasks.webp',
  'Professional insight': '/media/story/v4-expertise.webp',
  Technology: '/media/developer.webp',
  'Human behavior': '/media/conversation.webp',
  'Craft & skills': '/media/craft.webp',
}

export default function CreateTask(props) {
  const { loading, state } = useStore()
  if (loading)
    return (
      <Modal title={tr('Post a paid task')} onClose={props.onClose}>
        <p role="status">{tr('Loading your account…')}</p>
      </Modal>
    )
  return <CreateTaskForm key={state.address || 'guest'} {...props} />
}

function CreateTaskForm({ template, onClose, onCreated }) {
  const { state: storeState, config, taskAction, notify, busy } = useStore()
  const state = { ...storeState, config }
  const source = template && taskDetails(template)
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState({})
  const [accepted, setAccepted] = useState(false)
  const [form, setForm] = useState({
    title: source ? tr(source.title) : '',
    team: state.profile.organization || '',
    description: source ? tr(source.description) : '',
    purpose: source ? tr(source.purpose) : '',
    category: source?.category || 'Everyday life',
    reward: String(source?.reward || 12),
    slots: '5',
    deadline: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    requirements: source ? source.requirements.map((text) => tr(text)).join('\n') : '',
    modality: source?.modality || 'Text + examples',
    scope: source?.scope || 'research',
    duration: source?.duration || 'About 15 minutes',
    reviewDays: '3',
    currency: 'USDC',
  })
  const node = useRef(null)
  const sent = useRef(false)
  const taskId = useRef('req-' + randomId().slice(0, 10))
  // On-chain program: the company pays reward + the program's minimum platform margin per place.
  const program = state.config?.program
  const marginBps = program ? program.minMarginBps : 0
  const currency = form.currency || 'USDC'
  const scale = currency === 'SOL' ? 10000 : 100 // SOL: 4 decimals, stablecoins: 2
  const perItem = program
    ? Math.ceil((((Number(form.reward) || 0) * (10000 + marginBps)) / 10000) * scale - 1e-9) / scale
    : Number(form.reward) || 0
  const budget = Math.round(perItem * (Number(form.slots) || 0) * scale) / scale
  const balances = state.companyWallet.balances || {}
  const balance = balances[currency] ?? 0
  const currencies = state.config?.currencies?.task || ['USDC', 'USDT', 'SOL']
  const moveStep = (next) => {
    setStep(next)
    requestAnimationFrame(() =>
      node.current?.closest('dialog')?.scrollTo({ top: 0, behavior: 'instant' }),
    )
  }
  const set = (name, value) => {
    setForm((old) => ({ ...old, [name]: value }))
    setErrors((old) => ({ ...old, [name]: undefined }))
  }
  const normalized = () => ({
    ...form,
    title: form.title.trim(),
    team: form.team.trim(),
    description: form.description.trim(),
    purpose: form.purpose.trim() || form.description.trim(),
    requirements: form.requirements
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    reward: Number(form.reward),
    slots: Number(form.slots),
    reviewDays: Number(form.reviewDays),
  })
  const advance = () => {
    const all = validateTask(normalized())
    const fields =
      step === 0
        ? ['title', 'team', 'description', 'requirements']
        : ['reward', 'slots', 'deadline', 'scope']
    const next = Object.fromEntries(Object.entries(all).filter(([key]) => fields.includes(key)))
    setErrors(next)
    if (Object.keys(next).length) {
      requestAnimationFrame(() => node.current?.querySelector('[aria-invalid="true"]')?.focus())
      return
    }
    moveStep(step + 1)
  }
  const publish = async (event) => {
    event.preventDefault()
    if (step < 2) {
      advance()
      return
    }
    if (sent.current) return
    if (!accepted) {
      setErrors({ accepted: 'Confirm the published terms before funding the task.' })
      return
    }
    const task = {
      ...normalized(),
      id: taskId.current,
      image: images[form.category] || images['Everyday life'],
    }
    sent.current = true
    if (await taskAction('TASK_CREATE', { task })) {
      notify('Task published. Its budget is locked in the on-chain vault on Solana devnet.')
      onCreated(task.id)
    } else {
      sent.current = false
    }
  }
  return (
    <Modal
      title={tr('Post a paid task')}
      onClose={onClose}
      wide
      className="market-modal create-task-modal"
    >
      <ol className="create-task-steps">
        {['The brief', 'Terms & budget', 'Review & fund'].map((label, i) => (
          <li
            key={label}
            className={step === i ? 'active' : ''}
            aria-current={step === i ? 'step' : undefined}
          >
            <span>{i < step ? <Check size={16} /> : i + 1}</span>
            {tr(label)}
          </li>
        ))}
      </ol>
      <form ref={node} className="market-create-form" onSubmit={publish} noValidate>
        {step === 0 && (
          <>
            <p className="modal-description">
              {tr(
                'Start with one useful data gap. Describe what a person should deliver and how you will decide whether it meets the brief.',
              )}
            </p>
            <Field label="Request title" error={errors.title}>
              <input
                value={form.title}
                maxLength={100}
                onChange={(event) => set('title', event.target.value)}
                placeholder={tr('A specific experience your team needs')}
              />
            </Field>
            <div className="form-two-columns">
              <Field label="Team or project" error={errors.team}>
                <input
                  value={form.team}
                  maxLength={80}
                  onChange={(event) => set('team', event.target.value)}
                  placeholder={tr('Your AI team or data company')}
                />
              </Field>
              <Field label="Category">
                <select
                  value={form.category}
                  onChange={(event) => set('category', event.target.value)}
                >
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
                rows={4}
                maxLength={3000}
                value={form.description}
                onChange={(event) => set('description', event.target.value)}
                placeholder={tr(
                  'Describe the task, context, and what would make the contribution useful.',
                )}
              />
            </Field>
            <Field
              label="Why this helps your AI"
              hint="Help contributors understand the data gap they are filling."
            >
              <input
                value={form.purpose}
                maxLength={300}
                onChange={(event) => set('purpose', event.target.value)}
              />
            </Field>
            <Field
              label="Acceptance criteria"
              hint="One clear, measurable requirement per line."
              error={errors.requirements}
            >
              <textarea
                rows={4}
                maxLength={2000}
                value={form.requirements}
                onChange={(event) => set('requirements', event.target.value)}
                placeholder={tr('What must a successful contribution include?')}
              />
            </Field>
          </>
        )}
        {step === 1 && (
          <>
            <div className="form-two-columns">
              <Field label="Payment currency">
                <select value={currency} onChange={(event) => set('currency', event.target.value)}>
                  {['USDC', 'USDT', 'SOL'].map((code) => (
                    <option key={code} value={code} disabled={!currencies.includes(code)}>
                      {code}
                    </option>
                  ))}
                  <option value="LIVD" disabled>
                    {tr('LIVD (coming soon)')}
                  </option>
                </select>
              </Field>
              <Field
                label={tr('Reward per accepted experience ({0})', [currency])}
                error={errors.reward}
              >
                <input
                  type="number"
                  min={currency === 'SOL' ? '0.001' : '1'}
                  max={currency === 'SOL' ? '1000' : '100000'}
                  step={currency === 'SOL' ? '0.0001' : '0.01'}
                  inputMode="decimal"
                  value={form.reward}
                  onChange={(event) => set('reward', event.target.value)}
                />
              </Field>
              <Field label="Number of places" error={errors.slots}>
                <input
                  type="number"
                  min="1"
                  max="10000"
                  step="1"
                  inputMode="numeric"
                  value={form.slots}
                  onChange={(event) => set('slots', event.target.value)}
                />
              </Field>
            </div>
            <div className="form-two-columns">
              <Field label="Deadline" error={errors.deadline}>
                <input
                  type="date"
                  value={form.deadline}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(event) => set('deadline', event.target.value)}
                />
              </Field>
              <Field label="Review target">
                <select
                  value={form.reviewDays}
                  onChange={(event) => set('reviewDays', event.target.value)}
                >
                  {[1, 3, 7].map((day) => (
                    <option value={day} key={day}>
                      {tr('Within {0} days', [day])}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="form-two-columns">
              <Field label="Preferred format">
                <select
                  value={form.modality}
                  onChange={(event) => set('modality', event.target.value)}
                >
                  {[
                    ...new Set(
                      [
                        source?.modality,
                        'Text + examples',
                        'Video + reflection',
                        'Audio + transcript',
                        'Images + annotations',
                        'Sensor data + context',
                        'Screen + narration',
                        'Any useful format',
                      ].filter(Boolean),
                    ),
                  ].map((item) => (
                    <option key={item} value={item}>
                      {tr(item)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Estimated contributor time">
                <select
                  value={form.duration}
                  onChange={(event) => set('duration', event.target.value)}
                >
                  {[
                    ...new Set(
                      [
                        source?.duration,
                        '5 minutes',
                        '10 minutes',
                        'About 15 minutes',
                        '20–30 minutes',
                      ].filter(Boolean),
                    ),
                  ].map((item) => (
                    <option key={item} value={item}>
                      {tr(item)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Permitted use" error={errors.scope}>
              <select value={form.scope} onChange={(event) => set('scope', event.target.value)}>
                {['research', 'evaluation', 'commercial'].map((scope) => (
                  <option key={scope} value={scope}>
                    {tr(licenseTypes[scope].label)}
                  </option>
                ))}
              </select>
            </Field>
            <p className="market-license-detail">{tr(licenseTypes[form.scope].detail)}</p>
            <div className="task-budget-preview">
              <LockKeyhole size={24} />
              <div>
                <span>{tr('Budget to reserve')}</span>
                <strong>{money(budget, currency)}</strong>
                <p>
                  {tr('{0} per contribution × {1} places', [
                    money(Number(form.reward) || 0, currency),
                    Number(form.slots) || 0,
                  ])}
                  {program
                    ? ' · ' +
                      tr('includes {0}% platform margin, enforced by the Experloom program', [
                        marginBps / 100,
                      ])
                    : ''}
                </p>
              </div>
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <div className="task-publish-review">
              <span className="market-kicker">{tr('READY FOR CONTRIBUTORS')}</span>
              <h3>{form.title}</h3>
              <p>{form.description}</p>
              <ul className="task-requirements">
                {normalized().requirements.map((item, i) => (
                  <li key={i}>
                    <Check size={16} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <dl>
                <div>
                  <dt>{tr('Company')}</dt>
                  <dd>{form.team}</dd>
                </div>
                <div>
                  <dt>{tr('Reward')}</dt>
                  <dd>{money(Number(form.reward), currency)}</dd>
                </div>
                <div>
                  <dt>{tr('Places')}</dt>
                  <dd>{form.slots}</dd>
                </div>
                <div>
                  <dt>{tr('Permitted use')}</dt>
                  <dd>{tr(licenseTypes[form.scope].label)}</dd>
                </div>
                <div>
                  <dt>{tr('Budget to reserve')}</dt>
                  <dd>{money(budget, currency)}</dd>
                </div>
                <div>
                  <dt>{tr('Available company balance')}</dt>
                  <dd>{money(balance, currency)}</dd>
                </div>
              </dl>
            </div>
            {budget > balance && (
              <div className="task-feedback" role="alert">
                <p>
                  {tr(
                    MAINNET
                      ? 'Add enough {0} to your wallet before funding this task.'
                      : 'Get test funds in your company wallet before funding this task.',
                    [currency],
                  )}
                </p>
                {!MAINNET && (
                  <Button
                    variant="dark-outline"
                    onClick={() =>
                      taskAction('TASK_COMPANY_CREDIT', {
                        amount: Math.min(1000000, Math.max(1000, roundLIVD(budget - balance))),
                      })
                    }
                  >
                    <Plus size={17} />
                    {tr('Get test USDC, USDT & SOL')}
                  </Button>
                )}
              </div>
            )}
            <label className="market-check">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(event) => {
                  setAccepted(event.target.checked)
                  setErrors({})
                }}
              />
              <span>
                {tr(
                  'I agree to review against these criteria and release the stated reward for each accepted contribution.',
                )}
              </span>
            </label>
            {errors.accepted && (
              <p className="field-error" role="alert">
                {tr(errors.accepted)}
              </p>
            )}
            <p className="market-small">
              {program
                ? tr(
                    'The full budget is locked in an on-chain Experloom program vault before publication — not a company or platform wallet. Each approval pays the contributor directly from the vault. Closing the task returns the unused budget to your wallet.',
                  )
                : tr(
                    'The full budget is sent to the backend-managed escrow wallet before publication. After outstanding reviews are resolved, closing the task sends its unused budget back to your wallet.',
                  )}
            </p>
          </>
        )}
        <div className="market-wizard-actions">
          {step > 0 && (
            <Button variant="dark-outline" onClick={() => moveStep(step - 1)}>
              <ArrowLeft size={17} />
              {tr('Back')}
            </Button>
          )}
          <Button type="submit" variant="dark" disabled={busy || (step === 2 && budget > balance)}>
            {tr(step === 2 ? 'Reserve budget & publish' : 'Continue')}
            <ArrowRight size={18} />
          </Button>
        </div>
      </form>
      <DemoNotice />
    </Modal>
  )
}
