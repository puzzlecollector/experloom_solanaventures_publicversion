import { tr, isKorean } from '../locale'
import { randomId, sha256Bytes } from '../crypto'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Upload,
  FileText,
  Video,
  AudioLines,
  Image as ImageIcon,
  Braces,
  X,
  Check,
  CheckCircle2,
  ShieldCheck,
  Fingerprint,
  Sparkles,
  LoaderCircle,
  Save,
  Plus,
  Info,
  Download,
} from 'lucide-react'
import { Button, Eyebrow, Field, Pill } from '../components'
import { useStore, putFile, deleteFile, money } from '../store'
import { DevnetNotice } from '../live/UI'
import { categories, modalities, licenseTypes } from '../data'
import { PageFilm } from '../story'
import { contentReference } from '../chain'

const steps = ['Capture', 'Add context', 'Set your terms', 'Review & publish']
const emptyForm = {
  title: '',
  description: '',
  category: 'Everyday life',
  sourceText: '',
  context: '',
  action: '',
  outcome: '',
  reflection: '',
  price: '0.05',
  primaryUse: 'research',
  allowedLicenses: ['ownership', 'research', 'evaluation'],
  files: [],
  rights: false,
  consent: false,
  noSensitive: false,
  accepted: false,
  tags: '',
  language: isKorean ? 'Korean' : 'English',
}
const categoryImages = {
  'Driving data': 'story/v4-driving',
  'Speech & language': 'story/v4-voices',
  'Everyday life': 'city',
  'Craft & skills': 'craft',
  Technology: 'developer',
  Robotics: 'story/v4-tasks',
  'Human behavior': 'conversation',
  'Professional insight': 'story/v4-expertise',
}
const sample = {
  title: 'The small correction that saved the fold',
  description:
    'An original teaching example showing how I adjusted a simple clothes-folding task when the fabric caught. The useful part is the correction and the reason behind it.',
  category: 'Robotics',
  sourceText:
    'I laid a shirt on a clear table and started folding the sleeves inward. One sleeve caught underneath the body of the shirt. Pulling harder wrinkled the fabric. I stopped, released the sleeve, flattened it and started the fold again. This time the edges aligned. The important lesson was to remove the obstruction before continuing. This is a fictional demonstration outline for the local preview.',
  context: 'A sleeve catches underneath the shirt during an ordinary folding task.',
  action: 'Stop pulling, release the caught fabric, flatten the sleeve and restart the fold.',
  outcome: 'The edges align and the shirt folds without a trapped sleeve.',
  reflection:
    'The correction mattered more than the final image. Removing the obstruction worked better than applying more force.',
  tags: 'Household tasks, correction, human demonstration',
  price: '0.05',
}
const allowedExtensions =
  /\.(mp4|webm|mov|m4v|mp3|wav|m4a|ogg|flac|png|jpe?g|webp|gif|json|jsonl|ndjson|csv|tsv|parquet|txt|md|pdf|docx)$/i
const inferModality = (file) =>
  file.type.startsWith('video/')
    ? 'Video'
    : file.type.startsWith('audio/')
      ? 'Audio'
      : file.type.startsWith('image/')
        ? 'Images'
        : /\.(json|jsonl|ndjson|csv|tsv|parquet)$/i.test(file.name)
          ? 'Sensor data'
          : 'Text'
const FileIcon = ({ file }) =>
  file.type.startsWith('video/') ? (
    <Video size={22} />
  ) : file.type.startsWith('audio/') ? (
    <AudioLines size={22} />
  ) : file.type.startsWith('image/') ? (
    <ImageIcon size={22} />
  ) : /\.(json|jsonl|ndjson|csv|tsv|parquet)$/i.test(file.name) ? (
    <Braces size={22} />
  ) : (
    <FileText size={22} />
  )

export default function Contribute() {
  const { loading, state } = useStore()
  if (loading)
    return (
      <div className="market-loading" role="status">
        {tr('Opening your workspace…')}
      </div>
    )
  return <ContributeForm key={state.address || 'guest'} />
}

function ContributeForm() {
  const { state, dispatch, notify, requests, publishExperience } = useStore()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const request = requests.find((item) => item.id === params.get('request'))
  const [form, setForm] = useState(() => ({
    ...emptyForm,
    ...(request ? { category: request.category } : {}),
    ...state.draft,
    id: state.draft?.id || 'exp-' + randomId().slice(0, 16),
  }))
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState({})
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [published, setPublished] = useState(null)
  const input = useRef(null)
  const submitted = useRef(false)
  const contributionId = useRef(form.id)
  const stage = useRef(null)
  const latestDraft = useRef(form)
  latestDraft.current = form
  useEffect(
    () => () => {
      if (!submitted.current)
        dispatch({ type: 'DRAFT', address: state.address, payload: latestDraft.current })
    },
    [dispatch, state.address],
  )
  useEffect(() => {
    if (submitted.current) return
    const timer = setTimeout(() => {
      if (!submitted.current) dispatch({ type: 'DRAFT', address: state.address, payload: form })
    }, 400)
    return () => clearTimeout(timer)
  }, [form, dispatch, state.address])
  const update = (name, value) => {
    setForm((previous) => ({ ...previous, [name]: value }))
    setErrors((previous) => ({ ...previous, [name]: null }))
  }
  const setStage = (next) => {
    setStep(next)
    setTimeout(() => stage.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 20)
  }
  async function addFiles(fileList) {
    if (uploading) return
    setUploading(true)
    const files = Array.from(fileList)
    let total = form.files.reduce((sum, item) => sum + item.size, 0)
    const accepted = []
    const rejected = []
    for (const file of files) {
      if (!allowedExtensions.test(file.name)) {
        rejected.push(tr('{0}: unsupported format', [file.name]))
        continue
      }
      if (file.size > 25 * 1024 * 1024) {
        rejected.push(tr('{0}: exceeds 25 MB', [file.name]))
        continue
      }
      if (total + file.size > 50 * 1024 * 1024 || form.files.length + accepted.length >= 5) {
        rejected.push(tr('{0}: collection limit reached', [file.name]))
        continue
      }
      if (!file.size) {
        rejected.push(tr('{0}: empty file', [file.name]))
        continue
      }
      try {
        accepted.push(await putFile(file))
        total += file.size
      } catch (error) {
        rejected.push(file.name + ': ' + tr(error.message))
      }
    }
    if (accepted.length) {
      setForm((previous) => ({ ...previous, files: [...previous.files, ...accepted] }))
      notify(
        tr(
          accepted.length === 1
            ? '{0} file encrypted and uploaded to IPFS'
            : '{0} files encrypted and uploaded to IPFS',
          [accepted.length],
        ),
      )
    }
    if (rejected.length) setErrors((previous) => ({ ...previous, files: rejected.join('. ') }))
    else setErrors((previous) => ({ ...previous, files: null }))
    setUploading(false)
    if (input.current) input.current.value = ''
  }
  async function removeFile(file) {
    try {
      await deleteFile(file.id)
      update(
        'files',
        form.files.filter((item) => item.id !== file.id),
      )
    } catch {
      notify('Could not remove the file. Please try again.', 'error')
    }
  }
  function validate() {
    const next = {}
    if (step === 0 && !form.files.length && form.sourceText.trim().length < 40)
      next.sourceText = 'Add a file or write at least 40 characters about your experience.'
    if (step === 1) {
      if (form.title.trim().length < 5)
        next.title = 'Give your experience a title of at least 5 characters.'
      if (form.description.trim().length < 30)
        next.description = 'Add a short description of at least 30 characters.'
      for (const field of ['context', 'action', 'outcome', 'reflection'])
        if (form[field].trim().length < 10)
          next[field] = 'Add at least a short sentence (10 characters).'
    }
    if (step === 2) {
      if (
        !Number.isFinite(Number(form.price)) ||
        Number(form.price) < 0.01 ||
        Number(form.price) > 1000 ||
        Math.abs(Number(form.price) * 10000 - Math.round(Number(form.price) * 10000)) > 0.0001
      )
        next.price = 'Choose a base price between 0.01 and 1,000 SOL (up to 4 decimals).'
      if (!(form.allowedLicenses || []).length)
        next.allowedLicenses = 'Choose at least one ownership or access option.'
      if (!form.rights || !form.consent || !form.noSensitive)
        next.consent = 'Confirm all three rights and privacy statements to continue.'
    }
    if (step === 3 && !form.accepted)
      next.accepted = 'Confirm that you are ready to publish this shared contribution.'
    setErrors(next)
    return !Object.keys(next).length
  }
  async function publish() {
    if (!validate() || publishing) return
    setPublishing(true)
    try {
      const id = contributionId.current
      const contributor = state.profile.name.trim() || 'You'
      const raw = {
        title: form.title.trim(),
        context: form.context.trim(),
        action: form.action.trim(),
        outcome: form.outcome.trim(),
        reflection: form.reflection.trim(),
        sourceText: form.sourceText.trim(),
        files: form.files.map((file) => ({
          name: file.name,
          size: file.size,
          type: file.type,
          sha256: file.sha256,
        })),
      }
      const bytes = await sha256Bytes(new TextEncoder().encode(JSON.stringify(raw)))
      const fingerprint = [...new Uint8Array(bytes)]
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('')
      const types = [
        ...new Set([...(form.sourceText.trim() ? ['Text'] : []), ...form.files.map(inferModality)]),
      ]
      const total = form.files.reduce((sum, file) => sum + file.size, 0)
      const item = {
        id,
        title: raw.title,
        subtitle: form.description.trim().slice(0, 90),
        description: form.description.trim(),
        category: form.category,
        image: `/media/${categoryImages[form.category] || 'city'}.webp`,
        contributor,
        role: 'Experience contributor',
        location: 'Shared devnet marketplace',
        color: '#d3b794',
        modalities: types,
        price: Number(form.price),
        episodes: 1,
        duration: '1 documented episode',
        size: total
          ? total > 1024 * 1024
            ? `${(total / 1024 / 1024).toFixed(1)} MB`
            : `${(total / 1024).toFixed(1)} KB`
          : `${new Blob([form.sourceText]).size} bytes`,
        quality: 'Contributor supplied',
        tags: form.tags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean)
          .slice(0, 6),
        contents: [
          ...(form.sourceText.trim() ? ['Contributor-written experience narrative'] : []),
          ...form.files.map((file) => file.name),
          'Context, action, outcome, and perspective',
          'Encrypted experience package',
        ],
        context: raw.context,
        action: raw.action,
        outcome: raw.outcome,
        reflection: raw.reflection,
        sample: {
          situation: raw.context,
          action: raw.action,
          outcome: raw.outcome,
          perspective: raw.reflection,
          sourceText: raw.sourceText,
        },
        files: form.files,
        fingerprint,
        rightsConfirmed: true,
        consentConfirmed: true,
        primaryUse: (form.allowedLicenses || ['research'])[0],
        allowedLicenses: form.allowedLicenses || ['research', 'evaluation'],
        language: form.language,
        isOwn: true,
        synthetic: !!form.synthetic,
        createdAt: new Date().toISOString(),
        paused: false,
      }
      const publishedItem = await publishExperience(item)
      submitted.current = true
      setPublished(publishedItem)
      notify('Your experience is published in the shared devnet marketplace.')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      notify(error.message || 'Could not publish. Your draft and files are still saved.', 'error')
    } finally {
      setPublishing(false)
    }
  }
  if (published)
    return (
      <div className="app-page">
        <div className="publish-success page-container">
          <div className="success-orbit">
            <Check size={38} />
          </div>
          <Eyebrow>{tr('ONE HUMAN. A NEW POSSIBILITY.')}</Eyebrow>
          <h1>
            {tr('Your experience')}
            <br />
            <em>{tr('has a place here.')}</em>
          </h1>
          <p>
            {tr('“')}
            {tr(published.title)}
            {tr('” is now in the shared marketplace.')}
            <br />
            {tr('Your source, context, and terms are all in one place.')}
          </p>
          <div className="publish-preview">
            <img src={published.image} alt={tr('')} />
            <div>
              <Pill>{tr('Published on Experloom')}</Pill>
              <h3>{tr(published.title)}</h3>
              <span>
                {tr(money(published.price))}
                {tr(' base price · ')}
                {published.modalities.map((value) => tr(value)).join(' + ')}
              </span>
            </div>
          </div>
          <div className="button-row">
            <Button to={`/experience/${published.id}`} arrow>
              {tr('View your experience')}
            </Button>
            <Button to="/workspace/contributions" variant="dark-outline">
              {tr('Open workspace')}
              <ArrowUpRight size={16} />
            </Button>
          </div>
          <p className="mini-note">
            {tr(
              'Your source package is encrypted and pinned to IPFS. Buyers pay SOL to obtain the offered rights.',
            )}
          </p>
        </div>
      </div>
    )
  return (
    <>
      <PageFilm
        eyebrow="BECOME A HUMAN SOURCE"
        title={
          <>
            {tr('You already create')}
            <br />
            <span>{tr('intelligence.')}</span>
          </>
        }
        description="The skill you mastered. The problem you solved. The experience only you had. Package it, set your terms, and earn SOL when someone purchases it."
        film="v4-contribute"
        target="#contribution-studio"
        action="Create your knowledge asset"
        compact
      />
      <div className="app-page contribute-page contribute-v2" id="contribution-studio">
        <div className="page-container">
          <DevnetNotice />
          <div className="page-breadcrumb">
            <Link to="/">{tr('Experloom')}</Link>
            <span>{tr('/')}</span>
            <span>{tr('Share an experience')}</span>
            <span className="draft-status">
              <Check size={13} />
              {tr('Draft saves automatically')}
            </span>
          </div>
          <div className="contribute-heading">
            <div>
              <Eyebrow>{tr('YOUR KNOW-HOW HAS SOMEWHERE TO GO')}</Eyebrow>
              <h2>
                {tr('Only you have')}
                <br />
                <em>{tr('your perspective.')}</em>
              </h2>
              <p>{tr('Make it useful. Make it yours to share.')}</p>
            </div>
            <button
              className="sample-button"
              onClick={() => {
                const textFields = [
                  'title',
                  'description',
                  'sourceText',
                  'context',
                  'action',
                  'outcome',
                  'reflection',
                  'tags',
                ]
                const localizedSample = Object.fromEntries(
                  Object.entries(sample).map(([key, value]) => [
                    key,
                    textFields.includes(key) ? tr(value) : value,
                  ]),
                )
                setForm((previous) => ({ ...previous, ...localizedSample, synthetic: true }))
                setErrors({})
                notify('Sample experience filled in. Review it and make it your own.')
              }}
            >
              <Sparkles size={18} />
              <span>
                {tr('Just exploring?')}
                <strong>
                  {tr('Try a sample experience')}
                  <ArrowUpRight size={13} />
                </strong>
              </span>
            </button>
          </div>
          {tr(
            request && (
              <div className="request-context">
                <span>{tr('CONTRIBUTING TO A REQUEST')}</span>
                <strong>{tr(request.title)}</strong>
                <span>
                  {tr(money(request.reward, request.currency))}
                  {tr(' example reward')}
                </span>
              </div>
            ),
          )}
          <div className="contribute-layout">
            <aside className="contribute-steps">
              <nav aria-label={tr('Contribution steps')}>
                {steps.map((name, index) => (
                  <button
                    key={name}
                    className={step === index ? 'current' : step > index ? 'complete' : ''}
                    disabled={index > step}
                    onClick={() => setStage(index)}
                  >
                    <span>
                      {tr(step > index ? <Check size={16} /> : String(index + 1).padStart(2, '0'))}
                    </span>
                    <div>
                      {tr(name)}
                      <small>
                        {tr(
                          [
                            'Your files or your own words',
                            'The story behind the data',
                            'A license you understand',
                            'One last look',
                          ][index],
                        )}
                      </small>
                    </div>
                  </button>
                ))}
              </nav>
              <div className="contribute-tip">
                <Fingerprint size={28} strokeWidth={1.3} />
                <h3>
                  {tr('A person behind')}
                  <br />
                  {tr('every perspective.')}
                </h3>
                <p>
                  {tr(
                    'Context gives an experience its value. What surprised you? What changed your mind? That part matters.',
                  )}
                </p>
                <Link to="/experience-model">
                  {tr('Why experience matters')}
                  <ArrowUpRight size={14} />
                </Link>
              </div>
              <div className="local-save-note">
                <ShieldCheck size={15} />
                <span>{tr('Files are encrypted before upload to IPFS.')}</span>
              </div>
            </aside>
            <div className="contribute-stage" ref={stage}>
              <div className="stage-heading">
                <span>
                  {tr('STEP ')}
                  {tr(step + 1)}
                  {tr(' OF 4')}
                </span>
                <h2>
                  {tr(
                    [
                      'Start with a real moment.',
                      'Make the experience understandable.',
                      'Good boundaries make better sharing.',
                      'A useful contribution. On your terms.',
                    ][step],
                  )}
                </h2>
                <p>
                  {tr(
                    [
                      'Upload a recording, a document, structured data—or simply write it down.',
                      'Tell the next person what happened, and why it mattered.',
                      'Pick a price and confirm you have the right to share.',
                      'Check the context and license before adding it to the exchange.',
                    ][step],
                  )}
                </p>
              </div>
              {tr(
                step === 0 && (
                  <>
                    <div
                      className={`upload-zone ${dragging ? 'dragging' : ''}`}
                      onDragOver={(event) => {
                        event.preventDefault()
                        setDragging(true)
                      }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={(event) => {
                        event.preventDefault()
                        setDragging(false)
                        addFiles(event.dataTransfer.files)
                      }}
                    >
                      <input
                        ref={input}
                        type="file"
                        multiple
                        accept=".mp4,.webm,.mov,.m4v,.mp3,.wav,.m4a,.ogg,.flac,.png,.jpg,.jpeg,.webp,.gif,.json,.jsonl,.ndjson,.csv,.tsv,.parquet,.txt,.md,.pdf,.docx"
                        onChange={(event) => addFiles(event.target.files)}
                        aria-label={tr('Upload experience files')}
                      />
                      <span className="upload-icon">
                        {tr(
                          uploading ? (
                            <LoaderCircle className="spin" size={26} />
                          ) : (
                            <Upload size={26} />
                          ),
                        )}
                      </span>
                      <h3>
                        {tr(
                          uploading
                            ? 'Encrypting and uploading to IPFS…'
                            : 'Drop a little piece of your world.',
                        )}
                      </h3>
                      <p>{tr('Video, audio, images, documents, or structured data')}</p>
                      <Button
                        variant="dark-outline"
                        onClick={() => input.current?.click()}
                        disabled={uploading}
                      >
                        {tr('Choose files')}
                        <Plus size={16} />
                      </Button>
                      <span>{tr('25 MB per file · 50 MB total · Up to 5 files')}</span>
                    </div>
                    {tr(
                      errors.files && (
                        <p className="field-error" role="alert">
                          {tr(errors.files)}
                        </p>
                      ),
                    )}
                    {tr(
                      form.files.length > 0 && (
                        <div className="uploaded-files">
                          {form.files.map((file) => (
                            <div key={file.id}>
                              <FileIcon file={file} />
                              <div>
                                <strong>{tr(file.name)}</strong>
                                <span>
                                  {tr((file.size / 1024 / 1024).toFixed(2))}
                                  {tr(' MB · Encrypted on IPFS')}
                                </span>
                              </div>
                              <button
                                className="icon-btn"
                                aria-label={tr('Remove {0}', [file.name])}
                                onClick={() => removeFile(file)}
                              >
                                <X size={16} />
                              </button>
                            </div>
                          ))}
                        </div>
                      ),
                    )}
                    <div className="form-divider">
                      <span />
                      {tr('OR TELL IT IN YOUR OWN WORDS')}
                      <span />
                    </div>
                    <Field
                      label="Your experience"
                      hint="What did you try, notice, or learn? Include the parts a generic guide would miss."
                      error={errors.sourceText}
                    >
                      <textarea
                        rows={7}
                        maxLength={20000}
                        value={form.sourceText}
                        onChange={(event) => update('sourceText', event.target.value)}
                        placeholder={tr(
                          'I was trying to… What surprised me was… The thing that finally worked was…',
                        )}
                      />
                    </Field>
                    <div className="format-hints">
                      <span>
                        <Video size={15} />
                        {tr('Video')}
                      </span>
                      <span>
                        <AudioLines size={15} />
                        {tr('Audio')}
                      </span>
                      <span>
                        <ImageIcon size={15} />
                        {tr('Images')}
                      </span>
                      <span>
                        <FileText size={15} />
                        {tr('Text')}
                      </span>
                      <span>
                        <Braces size={15} />
                        {tr('Coordinates & data')}
                      </span>
                    </div>
                  </>
                ),
              )}
              {tr(
                step === 1 && (
                  <div className="context-form">
                    <Field label="Give it a name" error={errors.title}>
                      <input
                        maxLength={100}
                        placeholder={tr('The fix outside the manual')}
                        value={form.title}
                        onChange={(event) => update('title', event.target.value)}
                      />
                    </Field>
                    <Field label="A short description" error={errors.description}>
                      <textarea
                        rows={3}
                        maxLength={1500}
                        placeholder={tr('What could someone learn from this?')}
                        value={form.description}
                        onChange={(event) => update('description', event.target.value)}
                      />
                    </Field>
                    <div className="form-two-columns">
                      <Field label="Category">
                        <select
                          value={form.category}
                          onChange={(event) => update('category', event.target.value)}
                        >
                          {categories.slice(1).map((category) => (
                            <option key={category} value={category}>
                              {tr(category)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Language">
                        <select
                          value={form.language}
                          onChange={(event) => update('language', event.target.value)}
                        >
                          {[
                            'English',
                            'Korean',
                            'Spanish',
                            'Japanese',
                            'French',
                            'German',
                            'Other / multilingual',
                          ].map((language) => (
                            <option key={language} value={language}>
                              {tr(language)}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>
                    <div className="context-fields">
                      {[
                        [
                          'context',
                          '01',
                          'The situation',
                          'Where were you starting from? What were you trying to do?',
                        ],
                        [
                          'action',
                          '02',
                          'What you did',
                          'Which action, decision, or observation made a difference?',
                        ],
                        [
                          'outcome',
                          '03',
                          'What happened',
                          'What changed? A failure can be as useful as a success.',
                        ],
                        [
                          'reflection',
                          '04',
                          'Your perspective',
                          'How did it affect your understanding, confidence, or feelings?',
                        ],
                      ].map(([key, number, label, placeholder]) => (
                        <div key={key}>
                          <span>{tr(number)}</span>
                          <Field label={label} error={errors[key]}>
                            <textarea
                              rows={3}
                              maxLength={3000}
                              value={form[key]}
                              placeholder={tr(placeholder)}
                              onChange={(event) => update(key, event.target.value)}
                            />
                          </Field>
                        </div>
                      ))}
                    </div>
                    <Field label="Helpful tags" hint="Separate up to six tags with commas.">
                      <input
                        value={form.tags}
                        maxLength={180}
                        placeholder={tr('Debugging, tool use, problem solving')}
                        onChange={(event) => update('tags', event.target.value)}
                      />
                    </Field>
                  </div>
                ),
              )}
              {tr(
                step === 2 && (
                  <>
                    <div className="pricing-form">
                      <Field label="Base price (SOL)" error={errors.price}>
                        <div className="price-input">
                          <span>◎</span>
                          <input
                            type="number"
                            min="0.01"
                            max="1000"
                            step="0.01"
                            value={form.price}
                            onChange={(event) => update('price', event.target.value)}
                          />
                          <span>SOL</span>
                        </div>
                      </Field>
                      <div className="pricing-split">
                        <div>
                          <span>{tr('Your share on devnet')}</span>
                          <strong>
                            {tr(money((Number(form.price) || 0) * 0.9))}
                            <small>{tr('90%')}</small>
                          </strong>
                        </div>
                        <div>
                          <span>{tr('Platform share')}</span>
                          <strong>
                            {tr(money((Number(form.price) || 0) * 0.1))}
                            <small>{tr('10%')}</small>
                          </strong>
                        </div>
                      </div>
                      <p className="mini-note">
                        {tr(
                          'The Experloom program pays you 90% in SOL the moment someone buys; 10% is the platform fee. If an owner resells it, you keep earning a royalty. Network fees are covered by Experloom.',
                        )}
                      </p>
                    </div>
                    <h3 className="form-section-title">{tr('Ownership and access options')}</h3>
                    <p className="muted">
                      {tr(
                        'Set a base price in SOL. Offer an ownership transfer, research access, commercial training, or evaluation. Each scope shows its price below.',
                      )}
                    </p>
                    <div className="contributor-license-options">
                      {Object.entries(licenseTypes).map(([key, type]) => (
                        <label
                          key={key}
                          className={
                            (form.allowedLicenses || ['research', 'evaluation']).includes(key)
                              ? 'selected'
                              : ''
                          }
                        >
                          <input
                            type="checkbox"
                            aria-label={tr('Offer {0} license', [type.label])}
                            checked={(form.allowedLicenses || ['research', 'evaluation']).includes(
                              key,
                            )}
                            onChange={(event) =>
                              update(
                                'allowedLicenses',
                                event.target.checked
                                  ? [...(form.allowedLicenses || ['research', 'evaluation']), key]
                                  : (form.allowedLicenses || ['research', 'evaluation']).filter(
                                      (scope) => scope !== key,
                                    ),
                              )
                            }
                          />
                          <div>
                            <strong>
                              {tr(type.label)}
                              {tr(key === 'research' ? ' · base price' : '')}
                            </strong>
                            <p>{tr(type.detail)}</p>
                          </div>
                          <span>{tr(money((Number(form.price) || 0) * type.multiplier))}</span>
                        </label>
                      ))}
                    </div>
                    {tr(
                      errors.allowedLicenses && (
                        <p className="field-error" role="alert">
                          {tr(errors.allowedLicenses)}
                        </p>
                      ),
                    )}
                    <h3 className="form-section-title">
                      {tr('Your experience. Everyone’s boundaries.')}
                    </h3>
                    <div className="consent-checks">
                      {[
                        [
                          'rights',
                          'I created this contribution and have the rights to license it.',
                        ],
                        [
                          'consent',
                          'Everyone identifiable in this contribution has agreed to this use, or I have removed their identifying information.',
                        ],
                        [
                          'noSensitive',
                          'I have removed passwords, private client information, confidential work, and other information I cannot share.',
                        ],
                      ].map(([name, label]) => (
                        <label className="checkbox-row" key={name}>
                          <input
                            type="checkbox"
                            checked={form[name]}
                            onChange={(event) => update(name, event.target.checked)}
                          />
                          <span>{tr(label)}</span>
                        </label>
                      ))}
                    </div>
                    {tr(
                      errors.consent && (
                        <p className="field-error" role="alert">
                          {tr(errors.consent)}
                        </p>
                      ),
                    )}
                    <Link to="/privacy" target="_blank" className="text-link">
                      {tr('Read the privacy and consent principles')}
                      <ArrowUpRight size={15} />
                    </Link>
                  </>
                ),
              )}
              {tr(
                step === 3 && (
                  <>
                    <div className="review-card">
                      <img
                        src={`/media/${categoryImages[form.category]}.webp`}
                        alt={tr('Category illustration')}
                      />
                      <div>
                        <Pill>{tr(form.category)}</Pill>
                        <h3>{tr(form.title)}</h3>
                        <p>{tr(form.description)}</p>
                        <strong>
                          {tr(money(Number(form.price)))}
                          <span>{tr(' / research license')}</span>
                        </strong>
                      </div>
                    </div>
                    <div className="review-details">
                      {[
                        ['Situation', form.context],
                        ['Action', form.action],
                        ['Outcome', form.outcome],
                        ['Perspective', form.reflection],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <span>{tr(label)}</span>
                          <p>{tr(value)}</p>
                        </div>
                      ))}
                    </div>
                    <div className="review-source">
                      <FileText size={19} />
                      <span>
                        {tr(form.files.length)}
                        {tr(' uploaded file')}
                        {tr(form.files.length !== 1 ? 's' : '')}
                        {tr(form.sourceText ? ' + written narrative' : '')}
                        <small>
                          {tr(
                            'Your source package is encrypted and saved to IPFS when you publish.',
                          )}
                        </small>
                      </span>
                      <button className="text-btn" onClick={() => setStage(0)}>
                        {tr('Edit')}
                        <ArrowUpRight size={14} />
                      </button>
                    </div>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={form.accepted}
                        onChange={(event) => update('accepted', event.target.checked)}
                      />
                      <span>
                        {tr(
                          'I have reviewed this contribution and its license scopes. I authorize publishing this listing and uploading its encrypted source files.',
                        )}
                      </span>
                    </label>
                    {tr(
                      errors.accepted && (
                        <p className="field-error" role="alert">
                          {tr(errors.accepted)}
                        </p>
                      ),
                    )}
                  </>
                ),
              )}
              <div className="stage-actions">
                {tr(
                  step > 0 ? (
                    <Button
                      variant="dark-outline"
                      onClick={() => setStage(step - 1)}
                      disabled={publishing}
                    >
                      <ArrowLeft size={16} />
                      {tr('Back')}
                    </Button>
                  ) : (
                    <span className="stage-save">
                      <Check size={14} />
                      {tr('Your draft stays with you.')}
                    </span>
                  ),
                )}
                {tr(
                  step < 3 ? (
                    <Button
                      onClick={() => {
                        if (validate()) setStage(step + 1)
                      }}
                      disabled={uploading}
                    >
                      {tr('Continue')}
                      <ArrowRight size={17} />
                    </Button>
                  ) : (
                    <Button onClick={publish} disabled={publishing}>
                      {tr(
                        publishing ? (
                          <LoaderCircle className="spin" size={16} />
                        ) : (
                          <Plus size={17} />
                        ),
                      )}
                      {tr('Publish experience')}
                    </Button>
                  ),
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
