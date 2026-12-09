import { useEffect, useRef, useState } from 'react'
import { Captions, Play, Pause, Volume2, VolumeX } from 'lucide-react'
import { useMotion } from '../motion'
import { useSeekableVideoSource } from '../media'
import { isKorean } from '../locale'
import generated from './generated.json'
import reference from './reference.json'

export const say = (english, korean) => (isKorean ? korean : english)
export const clamp = (number, min = 0, max = 1) => Math.max(min, Math.min(max, number))

const documentary = new Set([
  'concentration',
  'permission',
  'live-performance',
  'headliner',
  'private-take',
  'listening',
  'fold-camera',
  'robot-factory',
  'robot-kitchen',
  'robot-watch',
  'worker-submit',
])
const walkthrough = new Set([
  'campaign-brief',
  'campaign-budget',
  'campaign-review',
  'campaign-film',
])
const generatedTakes = {
  concentration: 'closed-vault',
  permission: 'creator-keys',
  'private-take': 'artist-session',
}
const generatedTake = (name) =>
  generated[generatedTakes[name]] ? generatedTakes[name] : generated[name] ? name : null

const fallback = {
  hero: 'v4-manifesto',
  hands: 'v4-tasks',
  record: 'v4-contribute',
  robot: 'v4-detail-robot',
  reward: 'v4-perspective',
  watchmaker: 'v4-value-skill',
  driving: 'v4-driving',
  athlete: 'v4-future',
  voice: 'v4-voices',
  repair: 'v4-model-skill',
  power: 'v4-about-research',
  seller: 'v4-detail-kitchen',
  campaign: 'v4-teaser-tasks',
  buyer: 'v4-research',
  closing: 'v4-about',
}

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setMatches(media.matches)
    media.addEventListener('change', update)
    update()
    return () => media.removeEventListener('change', update)
  }, [query])
  return matches
}

export function filmPath(name, compact = false, extension = 'mp4') {
  const suffix = compact ? '-mobile' : ''
  if (walkthrough.has(name))
    return `/media/v6/stories/${name}-${isKorean ? 'ko' : 'en'}${suffix}.${extension}`
  const take = generatedTake(name)
  if (take) return `/media/v6/${take}${suffix}.${extension}`
  if (documentary.has(name)) return `/media/v6/stories/${name}${suffix}.${extension}`
  return reference[name]
    ? `/media/v6/licensed-${name}${suffix}.${extension}`
    : `/media/story/${fallback[name] || 'v4-manifesto'}${suffix}.${extension}`
}

export function preferredVideoFormat() {
  return document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"')
    ? 'mp4'
    : 'webm'
}

// Decode only nearby films. Prefer hardware-friendly H.264 where supported.
// The shared fallback buffers a scene only when its host cannot serve seeking.
export function Film({
  name,
  label,
  progress,
  priority = false,
  controls = true,
  className = '',
  position,
  originalAudio = false,
  onFinish,
}) {
  const root = useRef(null)
  const video = useRef(null)
  const [near, setNear] = useState(priority)
  const [visible, setVisible] = useState(priority)
  const [playing, setPlaying] = useState(false)
  const [manual, setManual] = useState(false)
  const [userPaused, setUserPaused] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [needsPlay, setNeedsPlay] = useState(false)
  const [audible, setAudible] = useState(false)
  const [captions, setCaptions] = useState(false)
  const compact = useMediaQuery('(max-width: 760px)')
  const [format] = useState(preferredVideoFormat)
  const { paused, reduced } = useMotion()
  const wanted = useRef(progress)
  const active = useRef(false)
  const originalSrc = filmPath(name, compact, format)
  const buffered = useSeekableVideoSource(video, originalSrc, near && progress !== undefined)
  const src = buffered?.url || originalSrc
  const automatic = !paused && !reduced
  wanted.current = progress
  active.current = visible && automatic && !manual && !userPaused

  useEffect(() => {
    const track = originalAudio && video.current?.textTracks?.[0]
    if (track) track.mode = captions ? 'showing' : 'disabled'
  }, [captions, originalAudio, src, ready])

  useEffect(() => {
    setReady(false)
    setFailed(false)
    setNeedsPlay(false)
    setManual(false)
    setUserPaused(false)
    setAudible(false)
  }, [src])

  useEffect(() => {
    if (!originalAudio || (visible && !paused)) return
    if (video.current) video.current.muted = true
    setAudible(false)
    setManual(false)
  }, [visible, paused, originalAudio])

  useEffect(() => {
    if (!originalAudio) return
    const silence = () => {
      if (document.hidden && video.current) {
        video.current.muted = true
        setAudible(false)
      }
    }
    document.addEventListener('visibilitychange', silence)
    return () => document.removeEventListener('visibilitychange', silence)
  }, [originalAudio])

  useEffect(() => {
    const loadObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true)
          loadObserver.disconnect()
        }
      },
      { rootMargin: '500px 0px' },
    )
    const playObserver = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      threshold: 0.05,
    })
    loadObserver.observe(root.current)
    playObserver.observe(root.current)
    return () => {
      loadObserver.disconnect()
      playObserver.disconnect()
    }
  }, [])

  useEffect(() => {
    const player = video.current
    if (!player || !near) return
    if (!visible || userPaused || (!automatic && !manual)) {
      player.pause()
    } else if (manual || progress === undefined) {
      player.play().catch((err) => {
        setPlaying(false)
        if (err?.name === 'NotAllowedError') setNeedsPlay(true)
      })
    } else {
      player.pause()
    }
  }, [near, visible, automatic, manual, userPaused, progress === undefined, src])

  useEffect(() => {
    const player = video.current
    if (!player || progress === undefined || !ready || !active.current) return
    let frame
    const seek = () => {
      if (!active.current || !Number.isFinite(player.duration) || player.duration <= 0) return
      const time = clamp(wanted.current) * Math.max(0, player.duration - 0.12)
      if (Math.abs(player.currentTime - time) > 0.065 && !player.seeking) player.currentTime = time
    }
    frame = requestAnimationFrame(seek)
    player.addEventListener('seeked', seek)
    return () => {
      cancelAnimationFrame(frame)
      player.removeEventListener('seeked', seek)
    }
  }, [progress, ready, visible, automatic, manual, userPaused, src])

  const toggle = () => {
    const player = video.current
    if (!player) return
    if (playing) {
      setAudible(false)
      setUserPaused(true)
      setManual(false)
      player.pause()
    } else {
      setUserPaused(false)
      setNear(true)
      setManual(true)
      player.play().catch(() => setPlaying(false))
    }
  }

  const listen = () => {
    const player = video.current
    if (!player) return
    if (audible) {
      player.muted = true
      setAudible(false)
      return
    }
    if (!player.getAttribute('src')) player.src = src
    setNear(true)
    setManual(true)
    setUserPaused(false)
    player.currentTime = 0
    player.muted = false
    setAudible(true)
    player.play().catch(() => {
      player.muted = true
      setAudible(false)
      setManual(false)
    })
  }

  return (
    <div
      ref={root}
      className={`v6-film ${className} ${ready ? 'is-ready' : ''}`}
      data-film={name}
      data-source={
        walkthrough.has(name)
          ? 'product-recording'
          : generatedTake(name)
            ? 'generated'
            : documentary.has(name)
              ? 'editorial'
              : reference[name]
                ? 'licensed'
                : 'v4'
      }
    >
      <img
        className="v6-film-poster"
        src={filmPath(name, compact, 'webp')}
        alt=""
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        style={{ objectPosition: position }}
      />
      <video
        ref={video}
        src={near && !failed ? src : undefined}
        data-original-src={originalSrc}
        poster={near ? filmPath(name, compact, 'webp') : undefined}
        muted={!audible}
        playsInline
        loop={!audible && !onFinish}
        preload={near ? 'auto' : 'none'}
        aria-label={label}
        style={{ objectPosition: position }}
        onLoadedData={() => setReady(true)}
        onPlay={() => {
          setPlaying(true)
          setNeedsPlay(false)
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          onFinish?.()
          if (audible) {
            video.current.muted = true
            setAudible(false)
            setManual(false)
            setUserPaused(true)
          }
        }}
        onError={() => {
          setFailed(true)
          setReady(false)
        }}
      >
        {originalAudio && (
          <track
            kind="captions"
            src={`/media/v6/stories/live-performance-${isKorean ? 'ko' : 'en'}.vtt`}
            srcLang={isKorean ? 'ko' : 'en'}
            label={say('English', '한국어')}
          />
        )}
      </video>
      {originalAudio && !failed && (
        <>
          <button type="button" className="v6-ledger-sound" onClick={listen} aria-pressed={audible}>
            {audible ? <Volume2 size={18} /> : <VolumeX size={18} />}
            {audible
              ? say('Mute performance', '실황 음소거')
              : say('Hear the performance', '공연 실황 듣기')}
          </button>
          <button
            type="button"
            className="v6-ledger-captions"
            aria-label={say('Performance captions', '공연 자막')}
            aria-pressed={captions}
            onClick={() => setCaptions(!captions)}
          >
            <Captions size={20} />
          </button>
        </>
      )}
      {(controls || needsPlay) && !failed && (
        <button
          type="button"
          className="v6-film-control"
          onClick={toggle}
          aria-label={
            playing ? say('Pause scene', '영상 일시 정지') : say('Play scene', '영상 재생')
          }
          aria-pressed={playing}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
          <span>{playing ? say('Pause', '정지') : say('Play', '재생')}</span>
        </button>
      )}
      {failed && <span className="v6-film-offline">{say('Scene preview', '장면 미리보기')}</span>}
    </div>
  )
}

export function useScrollScene(ref, count) {
  const [progress, setProgress] = useState(0)
  const { reduced } = useMotion()
  const short = useMediaQuery('(max-height: 560px) and (min-width: 600px)')
  const shortPhone = useMediaQuery('(max-width: 760px) and (max-height: 690px)')
  const staticMode = reduced || short || shortPhone
  useEffect(() => {
    if (staticMode) return
    let frame = 0
    const measure = () => {
      frame = 0
      if (!ref.current) return
      const rect = ref.current.getBoundingClientRect()
      const header = document.querySelector('.site-header')?.getBoundingClientRect().height || 72
      const next = clamp((header - rect.top) / Math.max(1, rect.height - innerHeight + header))
      setProgress((old) => (Math.abs(next - old) > 0.0002 ? next : old))
    }
    const update = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    const observer = new ResizeObserver(update)
    observer.observe(ref.current)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update, { passive: true })
    update()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [ref, staticMode])
  const index = Math.min(count - 1, Math.floor(progress * count))
  const jump = (target) => {
    if (!ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const header = document.querySelector('.site-header')?.getBoundingClientRect().height || 72
    window.scrollTo({
      top:
        scrollY +
        rect.top -
        header +
        (Math.max(1, rect.height - innerHeight + header) * (target + 0.15)) / count,
      behavior: reduced ? 'instant' : 'smooth',
    })
  }
  return { progress, index, local: clamp(progress * count - index), staticMode, jump }
}
