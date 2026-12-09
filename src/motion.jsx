import { tr } from './locale'
import { createContext, useContext, useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'

const MotionContext = createContext({ reduced: false, paused: false, toggle: () => {} })

export function MotionProvider({ children }) {
  const [reduced, setReduced] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setReduced(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.motion = paused || reduced ? 'paused' : 'playing'
  }, [paused, reduced])
  return (
    <MotionContext.Provider value={{ reduced, paused, toggle: () => setPaused((value) => !value) }}>
      {tr(children)}
    </MotionContext.Provider>
  )
}

export const useMotion = () => useContext(MotionContext)

export function MotionToggle() {
  const { reduced, paused, toggle } = useMotion()
  return (
    <button
      className="icon-btn global-motion-toggle"
      type="button"
      aria-label={tr(
        reduced
          ? 'Reduced motion enabled by your device'
          : paused
            ? 'Enable background motion'
            : 'Pause background motion',
      )}
      title={tr(
        reduced
          ? 'Your device prefers reduced motion'
          : paused
            ? 'Enable background motion'
            : 'Pause background motion',
      )}
      aria-pressed={paused || reduced}
      disabled={reduced}
      onClick={toggle}
    >
      {tr(paused || reduced ? <Play size={15} /> : <Pause size={15} />)}
    </button>
  )
}
