import { tr } from '../locale'
import { copyText } from '../browser'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowRight,
  Bookmark,
  Copy,
  Check,
  ShieldCheck,
  Play,
  FileText,
  Fingerprint,
  Download,
  CheckCircle2,
  MapPin,
  LockKeyhole,
  Video,
  AudioLines,
  Database,
  Image,
  ExternalLink,
} from 'lucide-react'
import { useStore, money, priceFor, downloadJSON, getFile, downloadBlob } from '../store'
import { licenseTypes, seedExperiences } from '../data'
import {
  assetOwner,
  PREVIEW_ACCOUNT,
  shortAddress,
  contentReference,
  canPurchase,
  primaryScope,
} from '../chain'
import { PageFilm, KnowledgeRow } from '../story'
import { experienceFilm } from '../v5/media'
import {
  Arrow,
  Button,
  Eyebrow,
  Avatar,
  Pill,
  Modal,
  EmptyState,
  ExperienceCard,
  useUI,
} from '../components'

export default function ExperienceDetail() {
  const { id } = useParams()
  const { state, experiences, dispatch, notify } = useStore()
  const { openCart } = useUI()
  const item =
    experiences.find((row) => row.id === id) || state.listings.find((row) => row.id === id)
  const [tab, setTab] = useState('Overview')
  const [license, setLicense] = useState('research')
  const [cid, setCid] = useState('')
  const [preview, setPreview] = useState(false)
  const [file, setFile] = useState(null)
  const [fileURL, setFileURL] = useState(null)
  const [fileText, setFileText] = useState(null)
  const [fileLoading, setFileLoading] = useState(false)
  useEffect(() => {
    setTab('Overview')
    setLicense(item ? primaryScope(item) : 'research')
    setPreview(false)
    setFile(null)
  }, [id, item?.onServer])
  useEffect(() => {
    let active = true
    setCid('')
    if (item)
      contentReference(item)
        .then((value) => {
          if (active) setCid(value.cid)
        })
        .catch(() => {})
    return () => {
      active = false
    }
  }, [item])
  useEffect(() => {
    if (!file) {
      setFileURL(null)
      setFileText(null)
      return
    }
    let cancelled = false
    let url
    setFileLoading(true)
    getFile(file.id)
      .then(async (result) => {
        if (!result) throw new Error('File unavailable')
        url = URL.createObjectURL(result.blob)
        const text =
          result.type.startsWith('text/') || /\.(json|csv|md|txt)$/i.test(result.name)
            ? (await result.blob.text()).slice(0, 12000)
            : null
        if (!cancelled) {
          setFileURL(url)
          setFileText(text)
          setFileLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFileLoading(false)
          notify(
            'This file is unavailable to your account or IPFS is temporarily unavailable.',
            'error',
          )
        }
      })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [file, notify])
  if (!item)
    return (
      <div className="app-page">
        <div className="page-container">
          <EmptyState
            icon={FileText}
            title={tr('That experience isn’t here.')}
            text="It may have been removed from the shared marketplace."
          >
            <Button to="/explore" arrow>
              {tr('Explore experiences')}
            </Button>
          </EmptyState>
        </div>
      </div>
    )
  const price = priceFor(item, license)
  const currentOwner = assetOwner(state, item)
  const ownedByMe = currentOwner === state.address
  const saved = state.saved.includes(item.id)
  const addToBag = () => {
    if (
      license !== 'ownership' &&
      state.rights.some((right) => right.asset_id === item.id && right.scope === license)
    ) {
      notify('You already hold this license. Open its files in your library.', 'error')
      return
    }
    if (!canPurchase(state, item)) {
      notify('This asset is not currently offered for sale.', 'error')
      return
    }
    dispatch({ type: 'CART_ADD', payload: { datasetId: item.id, license } })
    openCart()
  }
  const copyLink = async () => {
    try {
      await copyText(window.location.href)
      notify('Experience link copied')
    } catch {
      notify('Copy the URL from your browser address bar.', 'error')
    }
  }
  const related = experiences.filter((row) => row.id !== item.id && !row.isOwn).slice(0, 3)
  return (
    <>
      <PageFilm
        eyebrow={tr('{0} / HUMAN KNOWLEDGE ASSET', [item.category.toUpperCase()])}
        title={
          <>
            {tr('A human insight.')}
            <br />
            <span>{tr('Your next possibility.')}</span>
          </>
        }
        description={tr('{0} — acquire the defined ownership rights or choose an access license.', [
          item.title,
        ])}
        film={experienceFilm(item.id)}
        target="#asset-details"
        action="Explore this knowledge"
        compact
      />
      <div id="asset-details" className="app-page detail-page detail-v2">
        <div className="page-container">
          <div className="detail-breadcrumb">
            <Link to="/explore">
              <ArrowLeft size={15} />
              {tr('Back to the exchange')}
            </Link>
            <span>{tr(item.isOwn ? 'YOUR CONTRIBUTION' : 'ILLUSTRATIVE COLLECTION')}</span>
          </div>
          <div className="detail-layout">
            <div className="detail-main">
              <div className="detail-visual">
                <img src={item.image} alt={tr(item.title)} />
                <span className="detail-category">{tr(item.category)}</span>
                <button className="preview-play" onClick={() => setPreview(true)}>
                  <Play size={17} fill="currentColor" />
                  {tr('Explore a sample episode')}
                </button>
                <div className="detail-visual-bottom">
                  <span>
                    {tr(item.episodes)}
                    {tr(' EPISODES')}
                  </span>
                  <span>{item.modalities.map((value) => tr(value.toUpperCase())).join(' · ')}</span>
                </div>
              </div>
              <div className="detail-title-row">
                <div>
                  <Eyebrow>
                    {tr(item.role.toUpperCase())}
                    {tr(' / ')}
                    {tr(item.location)}
                  </Eyebrow>
                  <h2>{tr(item.title)}</h2>
                  <p>{tr(item.subtitle)}</p>
                </div>
                <button
                  className={`detail-save icon-btn ${saved ? 'saved' : ''}`}
                  aria-pressed={saved}
                  aria-label={tr(saved ? 'Unsave experience' : 'Save experience')}
                  onClick={() => {
                    dispatch({ type: 'SAVE', payload: id })
                    notify(saved ? 'Removed from saved' : 'Saved to your workspace')
                  }}
                >
                  <Bookmark fill={saved ? 'currentColor' : 'none'} size={21} />
                </button>
              </div>
              <div className="detail-meta">
                <div>
                  <Avatar name={item.contributor} color={item.color} />
                  <span>
                    <strong>{tr(item.contributor)}</strong>
                    <span>{tr(item.isOwn ? 'Contributor' : 'Contributor')}</span>
                  </span>
                </div>
                <button className="text-btn" onClick={copyLink}>
                  {tr('Share')}
                  <Copy size={14} />
                </button>
              </div>
              <div className="detail-tabs" role="tablist" aria-label={tr('Experience information')}>
                {['Overview', 'Experience preview', 'License & source'].map((name) => (
                  <button
                    key={name}
                    role="tab"
                    aria-selected={tab === name}
                    aria-controls="experience-tab-panel"
                    onClick={() => setTab(name)}
                  >
                    {tr(name)}
                  </button>
                ))}
              </div>
              <div id="experience-tab-panel" role="tabpanel" className="detail-tab-panel">
                {tr(
                  tab === 'Overview' && (
                    <>
                      <h2>{tr('The knowledge behind the moment.')}</h2>
                      <p>{tr(item.description)}</p>
                      <h3>{tr('Inside this experience')}</h3>
                      {tr(
                        item.usageRestrictions?.length > 0 && (
                          <div className="purpose-permissions">
                            <strong>{tr('Permissions that stay with this contribution')}</strong>
                            <ul>
                              {item.usageRestrictions.map((rule) => (
                                <li key={rule}>
                                  <ShieldCheck size={15} />
                                  {tr(rule)}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ),
                      )}
                      <ul className="contents-list">
                        {item.contents.map((content) => (
                          <li key={content}>
                            <CheckCircle2 size={17} />
                            {tr(content)}
                          </li>
                        ))}
                      </ul>
                      <div className="dataset-facts">
                        <div>
                          <span>{tr('Episodes')}</span>
                          <strong>{tr(item.episodes)}</strong>
                        </div>
                        <div>
                          <span>{tr('Recorded context')}</span>
                          <strong>{tr(item.duration)}</strong>
                        </div>
                        <div>
                          <span>{tr(item.isOwn ? 'Stored file size' : 'Stored file size')}</span>
                          <strong>{tr(item.size)}</strong>
                        </div>
                        <div>
                          <span>{tr('Version')}</span>
                          <strong>{tr('1.0')}</strong>
                        </div>
                      </div>
                      <h3>{tr('Built for')}</h3>
                      <div className="tag-list">
                        {item.tags.map((tag) => (
                          <Pill key={tag}>{tr(tag)}</Pill>
                        ))}
                      </div>
                      {tr(
                        (ownedByMe ||
                          state.rights.some(
                            (right) => right.asset_id === item.id && right.scope !== 'ownership',
                          )) &&
                          item.files?.length > 0 && (
                            <>
                              <h3>{tr('Your licensed source files')}</h3>
                              <div className="source-files">
                                {item.files.map((f) => (
                                  <button key={f.id} onClick={() => setFile(f)}>
                                    <FileText size={18} />
                                    <span>
                                      {tr(f.name)}
                                      <small>
                                        {tr((f.size / 1024).toFixed(1))}
                                        {tr(' KB')}
                                      </small>
                                    </span>
                                    <ArrowUpRight size={17} />
                                  </button>
                                ))}
                              </div>
                            </>
                          ),
                      )}
                    </>
                  ),
                )}
                {tr(
                  tab === 'Experience preview' && (
                    <>
                      <div className="preview-panel-heading">
                        <h2>{tr('One moment, in context.')}</h2>
                        <Pill>{tr(item.isOwn ? 'Your sample' : 'Example episode 01')}</Pill>
                      </div>
                      <div className="experience-sequence">
                        {[
                          ['01', 'Situation', item.context],
                          ['02', 'Action', item.action],
                          ['03', 'Outcome', item.outcome],
                          ['04', 'Perspective', item.reflection],
                        ].map(([number, title, text]) => (
                          <div key={title}>
                            <span>{tr(number)}</span>
                            <div>
                              <h3>{tr(title)}</h3>
                              <p>{tr(text)}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                      <Button
                        variant="dark-outline"
                        onClick={() =>
                          downloadJSON(
                            {
                              ...item.sample,
                              illustrative: !item.isOwn,
                              source: item.contributor,
                              title: item.title,
                            },
                            `${item.id}-sample.json`,
                          )
                        }
                      >
                        {tr('Download sample JSON')}
                        <Download size={16} />
                      </Button>
                    </>
                  ),
                )}
                {tr(
                  tab === 'License & source' && (
                    <>
                      <h2>{tr('Useful access. Clear boundaries.')}</h2>
                      <p>
                        {tr(
                          'Each license covers a specific use by one named licensee. Files are encrypted on IPFS. A Solana payment memo commits to the terms, and the backend grants access after finality.',
                        )}
                      </p>
                      <div className="license-comparison">
                        {Object.entries(licenseTypes)
                          .filter(
                            ([key]) => !item.allowedLicenses || item.allowedLicenses.includes(key),
                          )
                          .map(([key, value]) => (
                            <div key={key}>
                              <ShieldCheck size={20} />
                              <div>
                                <h3>{tr(value.label)}</h3>
                                <p>{tr(value.detail)}</p>
                              </div>
                              <strong>{tr(money(priceFor(item, key)))}</strong>
                            </div>
                          ))}
                      </div>
                      <div className="source-note">
                        <Fingerprint size={23} />
                        <div>
                          <h3>{tr('A record is not a guarantee.')}</h3>
                          <p>
                            {tr(
                              'A wallet signature proves control of an address, not copyright or a real-world identity. Contributors must hold the rights and consent they offer. The devnet registry is managed by the backend.',
                            )}
                          </p>
                        </div>
                      </div>
                      <Link to="/terms" className="text-link">
                        {tr('Read our license principles')}
                        <ArrowUpRight size={16} />
                      </Link>
                    </>
                  ),
                )}
              </div>
            </div>
            <aside className="license-sidebar">
              <div className="license-purchase">
                <Eyebrow>{tr('SOL · ON-CHAIN KNOWLEDGE EXCHANGE')}</Eyebrow>
                <h2>
                  {tr('Make it part')}
                  <br />
                  {tr('of what you build.')}
                </h2>
                <div className="asset-registry-mini">
                  <span>
                    <Fingerprint size={13} />
                    {tr('CURRENT OWNER')}
                    <code>{tr(shortAddress(currentOwner))}</code>
                  </span>
                  <span>
                    <Database size={13} />
                    {tr('CONTENT IDENTIFIER')}
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await copyText(cid)
                          notify('Manifest CID copied')
                        } catch {
                          notify('Copy the content ID from the source panel.', 'error')
                        }
                      }}
                      disabled={!cid}
                      title={tr(cid)}
                    >
                      {tr(cid ? cid.slice(0, 12) + '…' : 'Calculating…')}
                      <Copy size={11} />
                    </button>
                  </span>
                  <small>
                    {tr('Encrypted IPFS files · rights registered after a verified devnet payment')}
                  </small>
                </div>
                <fieldset className="license-choices">
                  <legend>{tr('Choose the rights that change hands')}</legend>
                  {Object.entries(licenseTypes)
                    .filter(
                      ([value]) => !item.allowedLicenses || item.allowedLicenses.includes(value),
                    )
                    .map(([value, type]) => (
                      <label key={value} className={license === value ? 'selected' : ''}>
                        <input
                          type="radio"
                          name="license"
                          value={value}
                          checked={license === value}
                          onChange={() => setLicense(value)}
                        />
                        <span>
                          <strong>{tr(type.label)}</strong>
                          <small>{tr(type.detail)}</small>
                        </span>
                        <span>{tr(money(priceFor(item, value)))}</span>
                      </label>
                    ))}
                </fieldset>
                <div className="license-price">
                  <div>
                    <strong>{tr(money(price))}</strong>
                    <span>
                      {tr(' / ')}
                      {tr(license === 'ownership' ? 'asset ownership' : 'access license')}
                    </span>
                  </div>
                  <span>{tr('One-time devnet purchase')}</span>
                </div>
                {tr(
                  ownedByMe ? (
                    <Button to="/workspace/ownership" variant="dark" className="full-width">
                      {tr('Manage your ownership')}
                      <Arrow />
                    </Button>
                  ) : !canPurchase(state, item) ? (
                    <div className="asset-unavailable">
                      <Fingerprint size={18} />
                      <p>
                        {tr(
                          'Ownership has moved to another wallet. This asset is not listed for a further sale.',
                        )}
                      </p>
                    </div>
                  ) : (
                    <Button className="full-width" onClick={addToBag}>
                      {tr('Add to knowledge bag')}
                      <ArrowRight size={17} />
                    </Button>
                  ),
                )}
                <div className="creator-split">
                  <span>
                    <Avatar name={item.contributor} color={item.color} />
                    {tr('Creator share')}
                  </span>
                  <strong>
                    {tr(money(price * 0.9))}
                    <span>{tr('90%')}</span>
                  </strong>
                </div>
                <div className="purchase-perks">
                  <span>
                    <Check size={14} />
                    {tr('Source stays with the knowledge')}
                  </span>
                  <span>
                    <Check size={14} />
                    {tr('Clear scope before you purchase')}
                  </span>
                  <span>
                    <Check size={14} />
                    {tr('Receipt in your workspace')}
                  </span>
                </div>
                <p className="mini-note">
                  {tr('Devnet SOL only.')}
                  {tr(' ')}
                  {tr(
                    item.isOwn
                      ? 'Your source files are encrypted and pinned to IPFS.'
                      : 'Checkout unlocks the listed files. Synthetic samples are labeled; they are not collected human datasets.',
                  )}
                </p>
              </div>
              <div className="buyer-request">
                <CircleArrow />
                <div>
                  <strong>{tr('Need something more specific?')}</strong>
                  <p>{tr('Let the right person find your question.')}</p>
                  <Link to="/requests">
                    {tr('Create a request')}
                    <ArrowUpRight size={14} />
                  </Link>
                </div>
              </div>
            </aside>
          </div>
          <div className="related-experiences">
            <div className="section-heading">
              <h2>{tr('Another perspective awaits.')}</h2>
              <Link className="text-link" to="/explore">
                {tr('All experiences')}
                <ArrowUpRight size={17} />
              </Link>
            </div>
            <div className="related-knowledge-list">
              {related.map((row, index) => (
                <KnowledgeRow item={row} index={index} key={row.id} />
              ))}
            </div>
          </div>
        </div>
        {tr(
          preview && (
            <Modal title={tr('An experience, unpacked')} wide onClose={() => setPreview(false)}>
              <div className="episode-modal">
                <img src={item.image} alt={tr('')} />
                <div>
                  <Eyebrow>{tr(item.isOwn ? 'YOUR EXPERIENCE' : 'ILLUSTRATIVE EPISODE')}</Eyebrow>
                  <h3>{tr(item.title)}</h3>
                  <div className="experience-sequence">
                    {[
                      ['01', 'Situation', item.context],
                      ['02', 'Action', item.action],
                      ['03', 'Outcome', item.outcome],
                      ['04', 'Perspective', item.reflection],
                    ].map(([n, name, value]) => (
                      <div key={n}>
                        <span>{tr(n)}</span>
                        <div>
                          <h3>{tr(name)}</h3>
                          <p>{tr(value)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <Button
                    variant="dark-outline"
                    onClick={() => {
                      setPreview(false)
                      setTab('Experience preview')
                      setTimeout(
                        () =>
                          document
                            .querySelector('.detail-tabs')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
                        50,
                      )
                    }}
                  >
                    {tr('View structured sample')}
                    <ArrowRight size={16} />
                  </Button>
                </div>
              </div>
            </Modal>
          ),
        )}
        {tr(
          file && (
            <Modal title={tr(file.name)} wide onClose={() => setFile(null)}>
              <div className="file-preview">
                {tr(fileLoading && <p>{tr('Opening your licensed file…')}</p>)}
                {tr(
                  fileURL && file.type.startsWith('image/') && (
                    <img src={fileURL} alt={tr(file.name)} />
                  ),
                )}
                {tr(
                  fileURL && file.type.startsWith('video/') && (
                    <video src={fileURL} controls playsInline />
                  ),
                )}
                {tr(fileURL && file.type.startsWith('audio/') && <audio src={fileURL} controls />)}
                {tr(fileText !== null && <pre>{tr(fileText)}</pre>)}
                {tr(
                  fileURL && !fileText && !/^(image|video|audio)\//.test(file.type) && (
                    <p>{tr('This format can be downloaded for use in your own tools.')}</p>
                  ),
                )}
                {tr(
                  fileURL && (
                    <a className="btn btn-dark-outline" href={fileURL} download={file.name}>
                      {tr('Download file')}
                      <Download size={16} />
                    </a>
                  ),
                )}
              </div>
            </Modal>
          ),
        )}
      </div>
    </>
  )
}

function CircleArrow() {
  return (
    <span className="circle-arrow">
      <ArrowUpRight size={20} />
    </span>
  )
}
