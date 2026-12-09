import { tr } from '../locale'
import { ArrowDown, Pause, Play } from 'lucide-react'
import { useMotion } from '../motion'

// Native range controls support touch, keyboard and assistive technology.
// Vertical scrolling stays native; there are no gesture traps or wheel handlers.
export function FilmTransport({
  title,
  status,
  progress,
  onSeek,
  playing,
  onPlay,
  manual,
  onResume,
}) {
  const { reduced, paused } = useMotion()
  const disabled = paused || status !== 'ready'
  const caption = reduced
    ? 'STILL IMAGE · REDUCED MOTION'
    : status === 'unavailable'
      ? 'POSTER PREVIEW · FILM UNAVAILABLE'
      : status === 'loading'
        ? 'LOADING THE FILM'
        : paused
          ? 'MOTION PAUSED'
          : playing
            ? 'PLAYING THE FILM'
            : manual
              ? 'YOUR FRAME · YOUR PACE'
              : 'THE FILM FOLLOWS YOUR SCROLL'
  return (
    <div className="touch-film-transport">
      <div className="touch-film-meta">
        <span role="status">{tr(caption)}</span>
        {tr(
          manual && (
            <button type="button" onClick={onResume}>
              {tr('Follow scroll ')}
              <ArrowDown size={12} />
            </button>
          ),
        )}
      </div>
      {tr(
        !reduced && (
          <div className="touch-film-tools">
            <button
              type="button"
              onClick={onPlay}
              disabled={disabled}
              aria-label={tr('{0} {1} film', [playing ? 'Pause' : 'Play', title])}
              aria-pressed={playing}
            >
              {tr(playing ? <Pause size={17} /> : <Play size={17} />)}
            </button>
            <input
              type="range"
              min="0"
              max="100"
              step="0.5"
              value={progress * 100}
              aria-label={tr('Explore {0} film', [title])}
              aria-valuetext={tr('{0} percent through the film', [Math.round(progress * 100)])}
              onChange={(event) => onSeek(Number(event.target.value) / 100)}
              disabled={disabled}
              style={{ '--film-progress': `${progress * 100}%` }}
            />
            <span>{tr(paused ? 'PAUSED' : status === 'unavailable' ? 'STILL' : 'DRAG')}</span>
          </div>
        ),
      )}
    </div>
  )
}
