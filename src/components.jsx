import { MAINNET } from './network.js'
import { tr, isKorean, alternateLanguageURL } from './locale'
import { randomId, sha256Bytes } from './crypto'
import {
  Children,
  cloneElement,
  isValidElement,
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { createPortal } from 'react-dom'
import {
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  Menu,
  X,
  Plus,
  Check,
  CheckCheck,
  Bookmark,
  ShoppingBag,
  Wallet,
  Bell,
  ChevronDown,
  ExternalLink,
  ShieldCheck,
  Fingerprint,
  Copy,
  Trash2,
  LoaderCircle,
  CircleHelp,
  MoveUpRight,
  Play,
  Pause,
  LogOut,
  AlertCircle,
  UserRound,
  Smartphone,
} from 'lucide-react'
import { APP_STORES, DAPP_STORE_QR, inAppShell } from './appStores'
import { useStore, money, priceFor, dateLabel, downloadJSON } from './store'
import { licenseTypes, seedExperiences } from './data'
import { LiveWalletModal, LiveCartModal, PaymentProgress } from './live/UI'
import { MotionToggle } from './motion'
import { SoundControls } from './v5/Sound'
import { assetOwner, PREVIEW_ACCOUNT, contentReference, canPurchase } from './chain'

export const Arrow = ({ diagonal = false, ...props }) =>
  diagonal ? <ArrowUpRight size={18} {...props} /> : <ArrowRight size={18} {...props} />
export function Logo({ small = false }) {
  return (
    <span className={`brand ${small ? 'brand-small' : ''}`}>
      <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path
          d="M7 15C24 15 24 33 41 33M7 24C24 24 24 6 41 6M7 33C24 33 24 15 41 15"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          transform="translate(0 4)"
        />
      </svg>
      <span>
        {tr('experloom')}
        <span className="brand-period">{tr('.')}</span>
      </span>
    </span>
  )
}
export function Button({
  children,
  to,
  variant = 'primary',
  className = '',
  arrow = false,
  ...props
}) {
  const Tag = to ? Link : 'button'
  return (
    <Tag
      {...(to ? { to } : { type: 'button' })}
      className={`btn btn-${variant} ${className}`}
      {...props}
    >
      {tr(children)}
      {tr(arrow && <Arrow />)}
    </Tag>
  )
}
export function Eyebrow({ children, dot = false, className = '' }) {
  return (
    <div className={`eyebrow ${className}`}>
      {tr(dot && <span className="live-dot" />)}
      {tr(children)}
    </div>
  )
}
export function Pill({ children, className = '' }) {
  return <span className={`pill ${className}`}>{tr(children)}</span>
}
export function Avatar({ name, color = '#d4a486', className = '' }) {
  return (
    <span className={`avatar ${className}`} style={{ '--avatar': color }}>
      {tr(
        name
          ?.split(' ')
          .map((word) => word[0])
          .slice(0, 2)
          .join(''),
      )}
    </span>
  )
}
export function Field({ label, hint, error, children, className = '' }) {
  const id = useId()
  const describedBy =
    [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') ||
    undefined
  const attach = (nodes) =>
    Children.map(nodes, (child) => {
      if (!isValidElement(child)) return child
      if (['input', 'textarea', 'select'].includes(child.type))
        return cloneElement(child, {
          id,
          'aria-describedby': describedBy,
          'aria-invalid': error ? true : undefined,
        })
      return child.props.children ? cloneElement(child, {}, attach(child.props.children)) : child
    })
  return (
    <div className={`field ${className}`}>
      <label className="field-label" htmlFor={id}>
        {tr(label)}
      </label>
      {tr(attach(children))}
      {tr(
        hint && (
          <span id={`${id}-hint`} className="field-hint">
            {tr(hint)}
          </span>
        ),
      )}
      {tr(
        error && (
          <span id={`${id}-error`} className="field-error" role="alert">
            {tr(error)}
          </span>
        ),
      )}
    </div>
  )
}
export function EmptyState({ icon: Icon = Bookmark, title, text, children }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon size={28} strokeWidth={1.4} />
      </span>
      <h3>{tr(title)}</h3>
      <p>{tr(text)}</p>
      {tr(children)}
    </div>
  )
}
export function Modal({ title, children, onClose, wide = false, className = '' }) {
  const dialog = useRef(null)
  const titleId = useId()
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
      node.close()
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      className={`modal ${wide ? 'modal-wide' : ''} ${className}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="modal-inner">
        <div className="modal-head">
          <h2 id={titleId}>{tr(title)}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label={tr('Close dialog')}
          >
            <X size={21} />
          </button>
        </div>
        {tr(children)}
      </div>
    </dialog>
  )
}

const UIContext = createContext(null)
export const useUI = () => useContext(UIContext)

export function AppLayout({ children }) {
  const { state, toast, storageError } = useStore()
  const [modal, setModal] = useState(null)
  const [walletReturn, setWalletReturn] = useState(false)
  const location = useLocation()
  useEffect(() => {
    setModal(null)
  }, [location.pathname])
  const ui = useMemo(
    () => ({
      openCart: () => setModal('cart'),
      openWallet: () => {
        setWalletReturn(false)
        setModal('wallet')
      },
      openNotifications: () => setModal('notifications'),
    }),
    [],
  )
  useEffect(() => {
    const open = () => {
      setWalletReturn(false)
      setModal('wallet')
    }
    window.addEventListener('experloom:open-wallet', open)
    return () => window.removeEventListener('experloom:open-wallet', open)
  }, [])
  return (
    <UIContext.Provider value={ui}>
      <a href="#main" className="skip-link">
        {tr('Skip to content')}
      </a>
      <Header />
      <main id="main" tabIndex={-1}>
        {tr(children)}
      </main>
      <Footer />
      {tr(toast && <Toast toast={toast} />)}
      {tr(
        storageError && (
          <div className="storage-alert" role="alert">
            {tr('Browser storage is full or unavailable. New changes may not persist.')}
          </div>
        ),
      )}
      {tr(
        (modal === 'cart' || (modal === 'wallet' && walletReturn)) && (
          <LiveCartModal
            onClose={() => setModal(null)}
            onWallet={() => {
              setWalletReturn(true)
              setModal('wallet')
            }}
          />
        ),
      )}
      {tr(
        modal === 'wallet' && (
          <LiveWalletModal onClose={() => setModal(walletReturn ? 'cart' : null)} />
        ),
      )}
      {tr(modal === 'notifications' && <NotificationsModal onClose={() => setModal(null)} />)}
      <RouteScroll />
      <PaymentProgress />
    </UIContext.Provider>
  )
}

function RouteScroll() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    const section = pathname.split('/')[1]
    const titles = {
      explore: 'The knowledge exchange',
      'use-cases': 'What human experience can teach',
      experience: 'A human knowledge asset',
      contribute: 'Create a knowledge asset',
      workspace: 'Your workspace',
      requests: 'Open requests',
      companies: 'The company workspace',
      'experience-model': 'The Experience Model',
      protocol: 'Experloom program · SOL / USDC / USDT + IPFS',
      about: 'Human intelligence. Human ownership.',
      privacy: 'Your perspective. Your boundaries.',
      terms: 'Ownership and access',
    }
    // The server already rendered route-specific SEO tags for the first page; update only on client navigation.
    if (window.__experloomSEOFirst === undefined)
      window.__experloomSEOFirst = !!document.querySelector('link[rel="canonical"]')
    if (window.__experloomSEOFirst) {
      window.__experloomSEOFirst = false
    } else {
      document.title = `${section ? tr(titles[section] || 'Human intelligence. Human ownership.') : isKorean ? '당신은 압니다. 아직 AI가 모르는 것을.' : 'You know something AI doesn’t.'} — Experloom`
      const description = isKorean
        ? 'Experloom은 Solana 기반 인간 데이터 마켓입니다. AI·로봇 팀은 USDC, USDT, SOL로 유료 데이터 과제를 올리고, 사람들은 자신의 경험 데이터를 판매·라이선스하고 로열티를 받습니다.'
        : 'Experloom is a human-data marketplace on Solana. AI and robotics teams post paid data tasks in USDC, USDT or SOL; people sell and license their experience data with creator royalties.'
      document.querySelector('meta[name="description"]')?.setAttribute('content', description)
      document
        .querySelector('meta[property="og:description"]')
        ?.setAttribute('content', description)
      document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title)
    }
    if (hash) {
      let target
      try {
        target = decodeURIComponent(hash.slice(1))
      } catch {
        target = hash.slice(1)
      }
      // Route chunks may arrive after this effect. Resolve the anchor when its
      // content mounts, rather than missing it on a slow mobile connection.
      let found = false
      let cancelled = false
      let frame = 0
      const cancel = () => {
        cancelled = true
      }
      const scroll = () => {
        const element = document.getElementById(target)
        if (!element || found || cancelled) return
        found = true
        observer.disconnect()
        const align = () => {
          if (!cancelled && element.isConnected) {
            if (element.closest('.v6-home')) {
              // WebKit can keep following a scrollIntoView target while the
              // surrounding films resize, even after the reader scrolls away.
              const inset =
                parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
              const top = element.getBoundingClientRect().top
              if (Math.abs(top - inset) > 16)
                window.scrollTo({ top: window.scrollY + top - inset, behavior: 'instant' })
            } else {
              element.scrollIntoView({ behavior: 'instant', block: 'start' })
            }
          }
        }
        align()
        // Mobile font swaps above a deep chapter can move it after initial layout.
        // Stop correcting the position as soon as the visitor takes control.
        frame = requestAnimationFrame(() => {
          Promise.resolve(document.fonts?.ready).then(() => {
            if (cancelled) return
            frame = requestAnimationFrame(() => {
              const top = element.getBoundingClientRect().top
              if (top > -window.innerHeight / 2 && top < window.innerHeight) align()
            })
          })
        })
      }
      const observer = new MutationObserver(scroll)
      observer.observe(document.getElementById('root'), { childList: true, subtree: true })
      const gestures = ['wheel', 'touchstart', 'pointerdown', 'keydown']
      for (const event of gestures) window.addEventListener(event, cancel, { passive: true })
      scroll()
      const deadline = setTimeout(() => observer.disconnect(), 5000)
      return () => {
        cancel()
        cancelAnimationFrame(frame)
        for (const event of gestures) window.removeEventListener(event, cancel)
        observer.disconnect()
        clearTimeout(deadline)
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash])
  return null
}

function Header() {
  const { state } = useStore()
  const ui = useUI()
  const { pathname } = useLocation()
  const [menu, setMenu] = useState(false)
  const [scrolled, setScrolled] = useState(window.scrollY > 30)
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 30)
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  useEffect(() => {
    setMenu(false)
  }, [pathname])
  const links = (
    <>
      <NavLink to="/explore">{tr('Buy experiences')}</NavLink>
      <NavLink to="/requests">{tr('Find paid tasks')}</NavLink>
      <NavLink to="/companies">{tr('For AI teams')}</NavLink>
      <NavLink to="/experience-model">{tr('Experience Model')}</NavLink>
    </>
  )
  return (
    <>
      <header className={`site-header ${scrolled || pathname !== '/' ? 'header-solid' : ''}`}>
        <Link className="logo-link" to="/" aria-label={tr('Experloom home')}>
          <Logo />
          <span className="edition-label">{tr('06')}</span>
        </Link>
        <nav className="desktop-nav" aria-label={tr('Main navigation')}>
          {tr(links)}
        </nav>
        <div className="header-actions">
          <LanguageSwitch />
          <SoundControls />
          <MotionToggle />
          <GetAppMenu />
          <button
            className="icon-btn cart-trigger"
            onClick={ui.openCart}
            aria-label={tr('Open knowledge bag, {0} items', [state.cart.length])}
          >
            <ShoppingBag size={19} />
            {tr(
              state.cart.length > 0 && <span className="count-dot">{tr(state.cart.length)}</span>,
            )}
          </button>
          <button
            className={`signin-btn ${state.wallet.connected ? 'is-signed-in' : ''}`}
            onClick={ui.openWallet}
            aria-label={tr(state.wallet.connected ? 'Account' : 'Sign in')}
          >
            <UserRound size={16} />
            <span>
              {state.wallet.connected
                ? state.profile.name || `${state.address.slice(0, 4)}…${state.address.slice(-4)}`
                : tr('Sign in')}
            </span>
          </button>
          <Link className="workspace-link" to="/workspace">
            {tr('Workspace')}
            <ArrowUpRight size={15} />
          </Link>
          <Button to="/contribute" className="header-cta">
            {tr('Sell an experience')}
            <Plus size={16} />
          </Button>
          <button
            className="icon-btn mobile-menu-trigger"
            aria-label={tr('Open navigation')}
            aria-expanded={menu}
            onClick={() => setMenu(true)}
          >
            <Menu />
          </button>
        </div>
      </header>
      {tr(
        menu && (
          <Modal
            title={tr('Explore Experloom')}
            onClose={() => setMenu(false)}
            className="mobile-menu"
          >
            <nav
              aria-label={tr('Mobile navigation')}
              onClick={(event) => {
                if (event.target.closest('a')) setMenu(false)
              }}
            >
              <button
                className="mobile-signin"
                onClick={() => {
                  setMenu(false)
                  ui.openWallet()
                }}
              >
                <UserRound size={18} />
                {state.wallet.connected ? state.profile.name || tr('Account') : tr('Sign in')}
              </button>
              {tr(links)}
              <Link to="/workspace">{tr('Workspace')}</Link>
              <Link to="/contribute">{tr('Sell an experience')}</Link>
              <Link to="/use-cases">{tr('Use cases')}</Link>
              <Link to="/protocol">{tr('The protocol')}</Link>
              {!inAppShell() && <Link to="/app">{tr('Get the app')}</Link>}
            </nav>
            <div className="mobile-story-controls">
              <LanguageSwitch expanded />
              <SoundControls inline />
              <MotionToggle />
            </div>
            <p>{tr('Intelligence starts with you.')}</p>
          </Modal>
        ),
      )}
    </>
  )
}

function LanguageSwitch({ expanded = false }) {
  return (
    <a
      className={`language-switch${expanded ? ' language-switch-expanded' : ''}`}
      href={alternateLanguageURL()}
      hrefLang={isKorean ? 'en' : 'ko'}
      lang={isKorean ? 'en' : 'ko'}
      aria-label={isKorean ? 'Switch to English' : '한국어로 보기'}
      title={isKorean ? 'Switch to English' : '한국어로 보기'}
      translate="no"
    >
      {expanded ? (isKorean ? 'English' : '한국어') : isKorean ? 'EN' : '한국어'}
    </a>
  )
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <Link to="/" aria-label={tr('Experloom home')}>
          <Logo />
        </Link>
        <p>
          {tr('The next leap in AI')}
          <br />
          {tr('starts with a human.')}
        </p>
        <div className="footer-links">
          <Link to="/companies">{tr('For AI teams')}</Link>
          <Link to="/use-cases">
            {tr('Explore the possibilities')}
            <ArrowUpRight size={15} />
          </Link>
          <Link to="/explore">
            {tr('Explore experiences')}
            <ArrowUpRight size={15} />
          </Link>
          <Link to="/contribute">
            {tr('Become a contributor')}
            <ArrowUpRight size={15} />
          </Link>
          <Link to="/experience-model">
            {tr('Experience Model')}
            <ArrowUpRight size={15} />
          </Link>
          <Link to="/requests">
            {tr('Find a request')}
            <ArrowUpRight size={15} />
          </Link>
        </div>
        <div className="footer-links">
          <Link to="/about">{tr('Our idea')}</Link>
          <Link to="/protocol">{tr('The protocol')}</Link>
          <Link to="/privacy">{tr('Privacy policy')}</Link>
          <Link to="/terms">{tr('Terms of use')}</Link>
          <Link to="/app">{tr('Get the app')}</Link>
          <Link to="/workspace/settings">{tr('Your settings')}</Link>
        </div>
      </div>
      <div className="footer-wordmark" aria-hidden="true">
        {tr('experloom')}
        <span>{tr('✳')}</span>
      </div>
      <div className="footer-bottom">
        <span>
          {tr('© ')}
          {tr(new Date().getFullYear())}
          {tr(' Experloom · A Common Intelligence concept')}
        </span>
        <span className="preview-label">
          <span />
          {tr(MAINNET ? 'Solana mainnet · beta' : 'Solana devnet demo · test tokens only')}
        </span>
        <span>{tr('Made for the human part.')}</span>
      </div>
    </footer>
  )
}

export function ExperienceCard({ item, compact = false }) {
  const { state, dispatch, notify } = useStore()
  const saved = state.saved.includes(item.id)
  return (
    <article className={`experience-card ${compact ? 'card-compact' : ''}`}>
      <div className="card-media">
        <Link to={`/experience/${item.id}`} tabIndex={-1} aria-hidden="true">
          <img
            src={item.image}
            alt={tr('')}
            loading="lazy"
            onError={(event) => {
              event.currentTarget.src = '/media/craft.webp'
              event.currentTarget.onerror = null
            }}
          />
        </Link>
        <span className="card-category">{tr(item.category)}</span>
        <button
          className={`save-btn ${saved ? 'is-saved' : ''}`}
          aria-label={tr(saved ? `Unsave ${item.title}` : `Save ${item.title}`)}
          aria-pressed={saved}
          onClick={() => {
            dispatch({ type: 'SAVE', payload: item.id })
            notify(saved ? 'Removed from saved experiences' : 'Saved to your workspace')
          }}
        >
          <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} />
        </button>
        <div className="card-media-bottom">
          <span>
            {item.modalities
              .slice(0, 2)
              .map((value) => tr(value))
              .join(' + ')}
          </span>
          <span>
            {tr(item.episodes)}
            {tr(' episodes')}
          </span>
        </div>
      </div>
      <div className="card-content">
        <div className="card-author">
          <Avatar name={item.contributor} color={item.color} />
          <span>
            {tr(item.contributor)}
            <span>{tr(item.role)}</span>
          </span>
        </div>
        <Link to={`/experience/${item.id}`} className="card-title">
          <h3>{tr(item.title)}</h3>
          <ArrowUpRight size={19} />
        </Link>
        <p>{tr(item.subtitle)}</p>
        <div className="card-bottom">
          <span>{tr(item.isOwn ? 'Your contribution' : 'Sample collection')}</span>
          <span>
            {tr('from')}
            {tr(' ')}
            <strong>
              {tr(
                money(
                  Math.min(
                    ...Object.keys(licenseTypes)
                      .filter(
                        (scope) => !item.allowedLicenses || item.allowedLicenses.includes(scope),
                      )
                      .map((scope) => priceFor(item, scope)),
                  ),
                ),
              )}
            </strong>
            <span className="price-unit">{tr(' / license')}</span>
          </span>
        </div>
      </div>
    </article>
  )
}

export function Accordion({ items }) {
  const [open, setOpen] = useState(0)
  return (
    <div className="accordion">
      {items.map(([title, text], index) => (
        <div className={`accordion-item ${open === index ? 'open' : ''}`} key={title}>
          <h3>
            <button
              aria-expanded={open === index}
              aria-controls={`faq-panel-${index}`}
              onClick={() => setOpen(open === index ? -1 : index)}
            >
              <span>{tr(title)}</span>
              {tr(open === index ? <X size={18} /> : <Plus size={18} />)}
            </button>
          </h3>
          <div id={`faq-panel-${index}`} hidden={open !== index}>
            <p>{tr(text)}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

function NotificationsModal({ onClose }) {
  const { state, dispatch } = useStore()
  useEffect(() => {
    dispatch({ type: 'READ_NOTIFICATIONS' })
  }, [dispatch])
  return (
    <Modal title={tr('Your updates')} onClose={onClose}>
      <div className="notification-list">
        {!state.notifications.length && (
          <p className="live-help">{tr('Your payment and submission updates will appear here.')}</p>
        )}
        {state.notifications.map((item) => (
          <article key={item.id}>
            <span>
              <Bell size={17} />
            </span>
            <div>
              <h3>{tr(item.title)}</h3>
              <p>{tr(item.message)}</p>
              {item.path && (
                <Link className="market-text-link" to={item.path} onClick={onClose}>
                  {tr('View details')}
                  <ArrowUpRight size={15} />
                </Link>
              )}
            </div>
          </article>
        ))}
      </div>
    </Modal>
  )
}

// Header "Get the app" dropdown: dApp Store QR + deep link, other stores marked coming soon.
function GetAppMenu() {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (event) => {
      if (event.type === 'keydown' ? event.key === 'Escape' : !ref.current?.contains(event.target))
        setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  if (inAppShell()) return null
  return (
    <div className="get-app-menu" ref={ref}>
      <button
        className="icon-btn get-app-trigger"
        aria-label={tr('Get the app')}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Smartphone size={18} />
      </button>
      {open && (
        <div className="get-app-popover" role="dialog" aria-label={tr('Get the app')}>
          <strong>{tr('Get the Experloom app')}</strong>
          <img
            src={DAPP_STORE_QR}
            alt={tr('QR code that opens Experloom in the Solana dApp Store')}
            width="148"
            height="148"
          />
          <small>{tr('Scan with a Solana phone (Seeker or Saga).')}</small>
          <ul>
            {APP_STORES.map((store) => (
              <li key={store.id} className={store.live ? 'is-live' : ''}>
                {store.live ? (
                  <a href={store.href}>
                    <span>{store.name}</span>
                    <em>{tr('Open')}</em>
                  </a>
                ) : (
                  <span>
                    <span>{store.name}</span>
                    <em>{tr('Coming soon')}</em>
                  </span>
                )}
              </li>
            ))}
          </ul>
          <Link to="/app" onClick={() => setOpen(false)}>
            {tr('More about the app')}
          </Link>
        </div>
      )}
    </div>
  )
}

// An open <dialog> sits in the browser's top layer and hides anything outside it,
// so a toast raised while a modal is open is rendered inside that dialog.
function Toast({ toast }) {
  const node = (
    <div className={`toast toast-${toast.kind}`} role="status">
      {tr(toast.kind === 'error' ? <AlertCircle size={19} /> : <Check size={19} />)}
      {tr(toast.message)}
    </div>
  )
  const dialog = typeof document !== 'undefined' ? document.querySelector('dialog[open]') : null
  return dialog ? createPortal(node, dialog) : node
}
