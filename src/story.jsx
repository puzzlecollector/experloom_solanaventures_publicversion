import { tr } from './locale'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUpRight, Bookmark, Check, Fingerprint, Pause, Play } from 'lucide-react'
import { useStore, priceFor } from './store'
import { useMotion } from './motion'
import { VIEWPORT_SETTLED_EVENT } from './viewport'
import { useSeekableVideoSource } from './media'
import { primaryScope, canPurchase, assetOwner, PREVIEW_ACCOUNT } from './chain'

export const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value))
export const range = (value, start, end) => clamp((value - start) / (end - start))
export const mix = (from, to, value) => from + (to - from) * clamp(value)
export const tokenPrice = (value) =>
  Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 })

// Prefer hardware-decoded H.264 where supported, with VP9 for browsers without it.
// Windows WebKit can advertise WebM yet stall on VP9; MP4 avoids that path.
const h264Available = Boolean(
  document.createElement('video').canPlayType('video/mp4; codecs="avc1.640020"'),
)
export function FilmSources({ asset, reversed = false }) {
  const mp4First = reversed ? !h264Available : h264Available
  return (mp4First ? ['mp4', 'webm'] : ['webm', 'mp4']).map((format) => (
    <source
      key={`${asset}-${format}`}
      src={`/media/story/${asset}.${format}`}
      type={`video/${format}`}
    />
  ))
}

export function useMotionPreference() {
  return useMotion().reduced
}

// The touch presentation keeps the complete story, including short landscape screens.
export function useCompactExperience() {
  const query = '(max-width: 1000px), (max-width: 1200px) and (max-height: 600px)'
  const [compact, setCompact] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const media = matchMedia(query)
    const update = () => setCompact(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return compact
}

export function Scene({ id, name, className = '', travel = 210, children, startAtTop = false }) {
  const element = useRef(null)
  const [progress, setProgress] = useState(0)
  const [chosenProgress, setChosenProgress] = useState(null)
  const compact = useCompactExperience()
  const reduced = useMotionPreference()
  useEffect(() => setChosenProgress(null), [compact])
  useEffect(() => {
    const node = element.current
    let raf = 0
    let nearby = true
    const update = () => {
      const rect = node.getBoundingClientRect()
      const pinned = getComputedStyle(node.firstElementChild).position === 'sticky'
      const value = pinned
        ? clamp(-rect.top / Math.max(1, rect.height - innerHeight))
        : startAtTop
          ? clamp(-rect.top / Math.max(1, rect.height - innerHeight * 0.45))
          : compact
            ? clamp((innerHeight * 0.8 - rect.top) / Math.max(1, rect.height - innerHeight * 0.2))
            : clamp((innerHeight - rect.top) / Math.max(1, rect.height + innerHeight))
      setProgress((previous) => (Math.abs(previous - value) > 0.0006 ? value : previous))
      raf = 0
    }
    const scroll = () => {
      if (nearby && !raf) raf = requestAnimationFrame(update)
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        nearby = entry.isIntersecting
        update()
      },
      { rootMargin: '50% 0px' },
    )
    observer.observe(node)
    const refresh = () => {
      observer.takeRecords()
      observer.unobserve(node)
      observer.observe(node)
      update()
    }
    const resize = new ResizeObserver(() => {
      if (nearby) scroll()
    })
    resize.observe(node)
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('resize', scroll)
    window.addEventListener(VIEWPORT_SETTLED_EVENT, refresh)
    update()
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('resize', scroll)
      window.removeEventListener(VIEWPORT_SETTLED_EVENT, refresh)
      observer.disconnect()
      resize.disconnect()
    }
  }, [startAtTop, compact])
  const seek = (fraction) => {
    // On a phone a chapter is a state selection, not a jump past its own diagram.
    if (compact) {
      setChosenProgress(clamp(fraction))
      return
    }
    const node = element.current
    window.scrollTo({
      top:
        node.getBoundingClientRect().top + scrollY + fraction * (node.offsetHeight - innerHeight),
      behavior: reduced ? 'instant' : 'smooth',
    })
  }
  return (
    <section
      id={id}
      ref={element}
      className={`story-scene ${className} ${reduced ? 'is-reduced' : ''}`}
      data-scene={name || id}
      data-presentation={compact ? 'touch' : 'desktop'}
      style={{ '--scene-height': `${travel}svh`, '--p': progress }}
    >
      <div className="story-sticky">
        {tr(
          children({
            progress:
              compact && chosenProgress !== null ? chosenProgress : reduced ? 0.85 : progress,
            scrollProgress: progress,
            reduced,
            compact,
            manual: compact && chosenProgress !== null,
            resume: () => setChosenProgress(null),
            seek,
          }),
        )}
      </div>
    </section>
  )
}

export function MobileChapters({
  labels,
  descriptions,
  progress,
  seek,
  manual,
  resume,
  label = 'Explore the steps',
}) {
  const compact = useCompactExperience()
  if (!compact) return null
  const active = Math.min(labels.length - 1, Math.floor(progress * labels.length))
  return (
    <div className="touch-chapters">
      <div className="touch-chapters-heading">
        <span>{tr(manual ? 'YOU CONTROL THE STORY' : 'SCROLL TO EXPLORE · TAP TO CHOOSE')}</span>
        {tr(
          manual && (
            <button type="button" onClick={resume}>
              {tr('Follow scroll ')}
              <ArrowDown size={13} />
            </button>
          ),
        )}
      </div>
      <nav aria-label={tr(label)} style={{ '--chapter-count': labels.length }}>
        {labels.map((text, index) => (
          <button
            type="button"
            key={text}
            className={active === index ? 'active' : ''}
            aria-pressed={active === index}
            onClick={() => seek((index + 0.6) / labels.length)}
          >
            <span>{tr(String(index + 1).padStart(2, '0'))}</span>
            {tr(text)}
          </button>
        ))}
      </nav>
      {tr(
        descriptions && (
          <p className="touch-chapter-description" aria-live="polite">
            {tr(descriptions[active])}
          </p>
        ),
      )}
    </div>
  )
}

export function Film({
  name,
  progress,
  className = '',
  auto = false,
  label,
  position,
  onTime,
  onStatus,
}) {
  const aliases = {
    humanity: 'v4-manifesto',
    human: 'v4-contribute',
    knowledge: 'v4-detail-software',
    robotics: 'v4-detail-robot',
    perspective: 'v4-perspective',
    connection: 'v4-protocol',
  }
  const [smallScreen, setSmallScreen] = useState(
    () => window.matchMedia('(max-width: 760px)').matches,
  )
  const baseAsset = aliases[name] || name
  const asset = baseAsset + (smallScreen && baseAsset.startsWith('v4-') ? '-mobile' : '')
  const { paused: globallyPaused } = useMotion()
  const ref = useRef(null)
  const frame = useRef(null)
  const latest = useRef(progress)
  const [near, setNear] = useState(false)
  const [ready, setReady] = useState(false)
  const [metadata, setMetadata] = useState(false)
  const [failed, setFailed] = useState(false)
  const [retried, setRetried] = useState(false)
  const [paused, setPaused] = useState(false)
  const reduced = useMotionPreference()
  const [visible, setVisible] = useState(true)
  const bufferedSource = useSeekableVideoSource(
    ref,
    `${asset}-${retried}`,
    near && !reduced && !failed,
  )
  useLayoutEffect(() => {
    setReady(false)
    setMetadata(false)
  }, [bufferedSource?.url])
  useEffect(() => {
    onStatus?.(failed ? 'unavailable' : reduced ? 'still' : ready ? 'ready' : 'loading')
  }, [failed, reduced, ready, onStatus])
  useEffect(() => {
    const query = window.matchMedia('(max-width: 760px)')
    const changed = () => setSmallScreen(query.matches)
    query.addEventListener('change', changed)
    const visibility = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      query.removeEventListener('change', changed)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
  latest.current = progress
  useEffect(() => {
    setReady(false)
    setMetadata(false)
    setFailed(false)
    setRetried(false)
  }, [asset])
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setNear(entry.isIntersecting)
        if (!entry.isIntersecting) {
          ref.current?.pause()
          setReady(false)
          setMetadata(false)
        }
      },
      { rootMargin: '400px' },
    )
    const node = frame.current
    observer.observe(node)
    const refresh = () => {
      // A resize followed by scroll restoration can leave cached intersections
      // stale in Chromium. Re-observe after the layout has settled.
      observer.takeRecords()
      observer.unobserve(node)
      observer.observe(node)
    }
    window.addEventListener(VIEWPORT_SETTLED_EVENT, refresh)
    return () => {
      observer.disconnect()
      window.removeEventListener(VIEWPORT_SETTLED_EVENT, refresh)
    }
  }, [])
  useEffect(() => {
    const movie = ref.current
    if (!movie || !metadata || !near || paused || globallyPaused || reduced || !visible) {
      movie?.pause()
      return
    }
    if (progress === undefined || (auto && progress < 0.006)) {
      movie.play().catch(() => {})
      return
    }
    movie.pause()
    const sync = () => {
      if (!Number.isFinite(movie.duration)) return
      const desired = clamp(latest.current ?? 0) * (movie.duration - 0.06)
      // Wait for a seekable range instead of repeatedly requesting an impossible
      // position while the complete download is being prepared.
      const seekable = movie.seekable
      let available = false
      for (let index = 0; index < seekable.length; index += 1) {
        if (desired >= seekable.start(index) && desired <= seekable.end(index)) available = true
      }
      if (!available) return
      if (!movie.seeking && Math.abs(movie.currentTime - desired) > 0.04)
        movie.currentTime = desired
    }
    sync()
    movie.addEventListener('seeked', sync)
    movie.addEventListener('progress', sync)
    return () => {
      movie.removeEventListener('seeked', sync)
      movie.removeEventListener('progress', sync)
    }
  }, [progress, ready, metadata, near, paused, globallyPaused, reduced, auto, visible])
  return (
    <div
      className={`story-film ${className} ${ready && !failed && !reduced ? 'film-ready' : ''}`}
      data-film={baseAsset}
      ref={frame}
      style={position ? { '--film-position': position } : undefined}
    >
      <img
        src={`/media/story/${asset}.webp`}
        alt={tr('')}
        loading={baseAsset === 'v4-manifesto' ? 'eager' : 'lazy'}
        fetchPriority={baseAsset === 'v4-manifesto' ? 'high' : undefined}
      />
      {tr(
        near && !reduced && !failed && (
          <video
            key={bufferedSource?.url || `${asset}-${retried}`}
            ref={ref}
            src={bufferedSource?.url}
            data-original-src={bufferedSource?.original}
            muted
            playsInline
            loop
            preload="auto"
            poster={`/media/story/${asset}.webp`}
            onLoadedData={() => setReady(true)}
            onLoadedMetadata={() => setMetadata(true)}
            onTimeUpdate={
              onTime
                ? (event) => {
                    const movie = event.currentTarget
                    if (Number.isFinite(movie.duration) && movie.duration > 0)
                      onTime(movie.currentTime / movie.duration)
                  }
                : undefined
            }
            onError={() => {
              if (retried) setFailed(true)
              else {
                setReady(false)
                setMetadata(false)
                setRetried(true)
              }
            }}
            aria-hidden="true"
          >
            {tr(!bufferedSource && <FilmSources asset={asset} reversed={retried} />)}
          </video>
        ),
      )}
      {tr(
        label && (
          <div className="film-caption">
            <span>
              <i />
              {tr(label)}
            </span>
            <button
              type="button"
              onClick={() => setPaused(!paused)}
              aria-label={tr(paused ? 'Play film' : 'Pause film')}
            >
              {tr(paused || reduced ? <Play size={12} /> : <Pause size={12} />)}
            </button>
          </div>
        ),
      )}
    </div>
  )
}

export function IndexLabel({ number, children, light = false }) {
  return (
    <div className={`index-label ${light ? 'index-light' : ''}`}>
      <span>{tr(number)}</span>
      <i />
      {tr(children)}
    </div>
  )
}

export function ChapterRail({ labels, progress, onJump, className = '' }) {
  const index = Math.min(labels.length - 1, Math.floor(progress * labels.length))
  return (
    <nav className={`story-rail ${className}`} aria-label={tr('Section chapters')}>
      {labels.map((label, i) => (
        <button
          type="button"
          key={label}
          className={i === index ? 'active' : ''}
          aria-current={i === index ? 'step' : undefined}
          onClick={() => onJump((i + 0.2) / labels.length)}
        >
          <span className="rail-line">
            <i style={{ transform: `scaleX(${clamp(progress * labels.length - i)})` }} />
          </span>
          <span className="rail-index">
            {tr('0')}
            {tr(i + 1)}
          </span>
          <span>{tr(label)}</span>
        </button>
      ))}
    </nav>
  )
}

export function Reveal({ children, className = '', style }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.07 },
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return (
    <div
      ref={ref}
      className={`reveal-block ${visible ? 'has-entered' : ''} ${className}`}
      style={style}
    >
      {tr(children)}
    </div>
  )
}

export function PageFilm({
  eyebrow,
  title,
  description,
  film = 'knowledge',
  target,
  action = 'Explore the exchange',
  children,
  id,
  compact = false,
}) {
  return (
    <Scene
      id={id}
      name={eyebrow}
      className={`page-film-scene ${compact ? 'page-film-compact' : ''}`}
      travel={compact ? 165 : 195}
    >
      {({ progress }) => (
        <>
          <div
            className="page-film-background"
            style={{ clipPath: `inset(${mix(4, 0, progress)}% ${mix(4, 0, progress)}% 0)` }}
          >
            <Film name={film} progress={progress} auto />
          </div>
          <div className="page-film-wash" />
          <div className="page-film-copy">
            <IndexLabel number="↗" light>
              {tr(eyebrow)}
            </IndexLabel>
            <h1>{tr(title)}</h1>
            <div className="page-film-bottom">
              <p>{tr(description)}</p>
              {tr(
                target && (
                  <a className="story-button" href={target}>
                    {tr(action)}
                    <ArrowDown size={18} />
                  </a>
                ),
              )}
            </div>
          </div>
          {tr(
            children && (
              <div className="page-film-extra" style={{ opacity: mix(0.2, 1, progress) }}>
                {tr(children)}
              </div>
            ),
          )}
          <div className="page-film-coordinate">
            {tr('HUMAN SOURCE / ON-CHAIN VALUE')}
            <span>
              {tr(String(Math.floor(progress * 100)).padStart(2, '0'))}
              {tr(' : 100')}
            </span>
          </div>
        </>
      )}
    </Scene>
  )
}

export function KnowledgeRow({ item, index = 0 }) {
  const { state, dispatch, notify } = useStore()
  const saved = state.saved.includes(item.id)
  const scope = primaryScope(item)
  const available = canPurchase(state, item)
  const yours = assetOwner(state, item).toLowerCase() === PREVIEW_ACCOUNT.toLowerCase()
  const price = priceFor(item, scope)
  return (
    <Reveal className="knowledge-row-wrap">
      <article className="knowledge-row" data-testid="knowledge-row">
        <span className="knowledge-number">{tr(String(index + 1).padStart(2, '0'))}</span>
        <Link
          className="knowledge-image"
          to={`/experience/${item.id}`}
          tabIndex={-1}
          aria-hidden="true"
        >
          <img src={item.image} alt={tr('')} loading="lazy" />
          <span>
            <Fingerprint size={13} />
            {tr(' HUMAN SOURCE')}
          </span>
        </Link>
        <div className="knowledge-main">
          <span className="knowledge-category">
            {tr(item.category)} <i />
            {tr(' ON-CHAIN ASSET')}
          </span>
          <Link to={`/experience/${item.id}`}>
            <h3>
              {tr(item.title)}
              <ArrowUpRight size={21} />
            </h3>
          </Link>
          <p>{tr(item.subtitle)}</p>
          <div className="knowledge-formats">
            {item.modalities.slice(0, 3).map((format) => (
              <span key={format}>{tr(format)}</span>
            ))}
            <span>
              {tr(item.episodes)}
              {tr(' episodes')}
            </span>
          </div>
        </div>
        <div className="knowledge-source">
          <span>{tr('CONTRIBUTED BY')}</span>
          <strong>{tr(item.contributor)}</strong>
          <small>{tr(item.role)}</small>
          <span className="knowledge-source-mark">
            <Check size={12} /> {tr(item.isOwn ? 'Your asset' : 'Illustrative asset')}
          </span>
        </div>
        <div className="knowledge-value">
          <button
            type="button"
            className={`knowledge-save ${saved ? 'saved' : ''}`}
            aria-label={tr('{0} {1}', [saved ? 'Unsave' : 'Save', item.title])}
            aria-pressed={saved}
            onClick={() => {
              dispatch({ type: 'SAVE', payload: item.id })
              notify(saved ? 'Removed from saved' : 'Saved to your workspace')
            }}
          >
            <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
          </button>
          <span>
            {tr(
              available
                ? scope === 'ownership'
                  ? 'OWNERSHIP TRANSFER'
                  : 'ACCESS LICENSE'
                : 'CURRENT STATUS',
            )}
          </span>
          <strong className={!available ? 'knowledge-owned-status' : ''}>
            {tr(available ? tokenPrice(price) : yours ? 'Yours' : 'Transferred')}
            {tr(available && <small>{tr('LIVD')}</small>)}
          </strong>
          <Link to={`/experience/${item.id}`}>
            {tr('View asset')}
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </article>
    </Reveal>
  )
}

export function HashArt({ seed = 4, size = 11 }) {
  return (
    <div className="hash-art" style={{ '--hash-size': size }} aria-hidden="true">
      {tr(
        Array.from({ length: size * size }, (_, i) => (
          <i key={i} className={Math.sin((i + seed) * 127.1) > -0.05 ? 'filled' : ''} />
        )),
      )}
    </div>
  )
}
