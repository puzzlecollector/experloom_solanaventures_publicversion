import { tr } from '../locale'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, SlidersHorizontal, X, AudioLines } from 'lucide-react'

// Original procedural sound. No external audio, tracking, microphone, or media permissions.
class SoundEngine {
  constructor() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) throw new Error('Web Audio is unavailable')
    this.context = new Audio()
    this.output = this.context.createGain()
    this.output.gain.value = 0
    this.scoreOutput = this.context.createGain()
    this.scoreOutput.gain.value = 0
    this.scoreOutput.connect(this.output)
    const compressor = this.context.createDynamicsCompressor()
    compressor.threshold.value = -16
    compressor.ratio.value = 4
    this.output.connect(compressor)
    compressor.connect(this.context.destination)
    this.enabled = false
    this.music = true
    this.volume = 0.3
    this.lastClick = -Infinity
    this.scoreIndex = 0
    this.timer = null
  }
  async enable() {
    await this.context.resume()
    this.enabled = true
    this.output.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.08)
    if (this.music) this.startScore()
    this.cue('open')
  }
  disable() {
    this.enabled = false
    this.stopScore()
    this.output.gain.setTargetAtTime(0, this.context.currentTime, 0.06)
  }
  setVolume(value) {
    this.volume = value
    this.output.gain.setTargetAtTime(this.enabled ? value : 0, this.context.currentTime, 0.05)
  }
  setMusic(value) {
    this.music = value
    if (value && this.enabled) this.startScore()
    else this.stopScore()
  }
  tone(frequency, when, length, level, type = 'sine', pan = 0, destination = this.output) {
    const ctx = this.context
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const stereo = ctx.createStereoPanner()
    osc.type = type
    osc.frequency.setValueAtTime(frequency, when)
    stereo.pan.value = pan
    gain.gain.setValueAtTime(0, when)
    gain.gain.linearRampToValueAtTime(level, when + Math.min(0.02, length / 5))
    gain.gain.exponentialRampToValueAtTime(0.0001, when + length)
    osc.connect(gain)
    gain.connect(stereo)
    stereo.connect(destination)
    osc.start(when)
    osc.stop(when + length + 0.04)
    osc.onended = () => {
      osc.disconnect()
      gain.disconnect()
      stereo.disconnect()
    }
  }
  cue(kind = 'click', step = 0) {
    if (!this.enabled || this.context.state !== 'running') return
    const now = this.context.currentTime
    if (kind === 'click') {
      if (now - this.lastClick < 0.07) return
      this.lastClick = now
      this.tone(760, now, 0.045, 0.13)
      this.tone(220, now, 0.065, 0.1)
    } else if (kind === 'success') {
      ;[440, 554.37, 659.25, 880].forEach((note, i) =>
        this.tone(note, now + i * 0.085, 0.7, 0.075, 'sine', (i - 1.5) * 0.24),
      )
    } else if (kind === 'chapter') {
      const notes = [220, 277.18, 329.63, 440, 493.88]
      this.tone(notes[step % notes.length], now, 0.85, 0.055, 'sine', 0.3)
      this.tone(notes[step % notes.length] * 2, now + 0.08, 0.55, 0.025, 'sine', -0.3)
    } else {
      this.tone(220, now, 0.65, 0.085)
      this.tone(440, now + 0.12, 1.0, 0.05)
      this.tone(659.25, now + 0.24, 1.4, 0.025)
    }
  }
  startScore() {
    if (this.timer || !this.enabled) return
    this.scoreOutput.gain.setTargetAtTime(1, this.context.currentTime, 0.12)
    const chords = [
      [110, 164.81, 220],
      [130.81, 196, 261.63],
      [146.83, 220, 293.66],
      [123.47, 185, 246.94],
    ]
    const play = () => {
      if (!this.enabled || !this.music || document.hidden) return
      const now = this.context.currentTime
      chords[this.scoreIndex++ % chords.length].forEach((note, i) => {
        this.tone(note, now + i * 0.14, 6.5, 0.026, 'sine', (i - 1) * 0.55, this.scoreOutput)
        this.tone(
          note * 2,
          now + 1.5 + i * 0.22,
          4.4,
          0.008,
          'sine',
          (1 - i) * 0.45,
          this.scoreOutput,
        )
      })
    }
    play()
    this.timer = window.setInterval(play, 6200)
  }
  stopScore() {
    window.clearInterval(this.timer)
    this.timer = null
    this.scoreOutput.gain.setTargetAtTime(0, this.context.currentTime, 0.06)
  }
  destroy() {
    this.stopScore()
    this.context.close().catch(() => {})
  }
}

const SoundContext = createContext({
  enabled: false,
  volume: 0.3,
  music: true,
  toggle: () => {},
  cue: () => {},
})

export function SoundProvider({ children }) {
  const engine = useRef(null)
  const enabledRef = useRef(false)
  const settings = useRef({ volume: 0.3, music: true })
  const [enabled, setEnabled] = useState(false)
  const [volume, setVolumeState] = useState(0.3)
  const [music, setMusicState] = useState(true)
  const [unavailable, setUnavailable] = useState(false)
  const toggle = useCallback(async () => {
    try {
      if (enabledRef.current) {
        engine.current?.disable()
        enabledRef.current = false
        setEnabled(false)
      } else {
        if (!engine.current) {
          engine.current = new SoundEngine()
          engine.current.setVolume(settings.current.volume)
          engine.current.setMusic(settings.current.music)
        }
        await engine.current.enable()
        enabledRef.current = true
        setEnabled(true)
      }
    } catch {
      setUnavailable(true)
    }
  }, [])
  const cue = useCallback((kind, step) => engine.current?.cue(kind, step), [])
  const setVolume = (value) => {
    settings.current.volume = value
    setVolumeState(value)
    engine.current?.setVolume(value)
  }
  const setMusic = (value) => {
    settings.current.music = value
    setMusicState(value)
    engine.current?.setMusic(value)
  }
  useEffect(() => {
    document.documentElement.dataset.sound = enabled ? 'on' : 'off'
  }, [enabled])
  useEffect(() => {
    const click = (event) => {
      const element = event.target.closest?.('button, a, select, input[type="checkbox"]')
      if (element && !element.closest('[data-sound="off"]') && !element.disabled)
        engine.current?.cue('click')
    }
    const visibility = () => {
      const audio = engine.current
      if (!audio) return
      if (document.hidden) {
        audio.stopScore()
        audio.context.suspend().catch(() => {})
      } else if (enabledRef.current) {
        audio.context
          .resume()
          .then(() => {
            if (audio.music) audio.startScore()
          })
          .catch(() => {})
      }
    }
    document.addEventListener('click', click, true)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      document.removeEventListener('click', click, true)
      document.removeEventListener('visibilitychange', visibility)
      engine.current?.destroy()
      engine.current = null
    }
  }, [])
  return (
    <SoundContext.Provider
      value={{ enabled, unavailable, volume, music, toggle, setVolume, setMusic, cue }}
    >
      {tr(children)}
    </SoundContext.Provider>
  )
}

export const useSound = () => useContext(SoundContext)

export function SoundControls({ inline = false }) {
  const sound = useSound()
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  useEffect(() => {
    if (!open) return
    const outside = (event) => {
      if (!inline && !root.current?.contains(event.target)) setOpen(false)
    }
    const escape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open, inline])
  return (
    <div className="cinema-sound" ref={root} data-sound="off">
      <button
        className={`sound-switch ${sound.enabled ? 'sound-enabled' : ''}`}
        onClick={sound.toggle}
        aria-label={tr(sound.enabled ? 'Mute sound' : 'Enable sound')}
        aria-pressed={sound.enabled}
        disabled={sound.unavailable}
        title={tr(
          sound.unavailable ? 'Sound is unavailable in this browser' : 'Optional sound design',
        )}
      >
        {tr(sound.enabled ? <Volume2 size={17} /> : <VolumeX size={17} />)}
        <span>
          {tr('Sound ')}
          {tr(sound.enabled ? 'on' : 'off')}
        </span>
        <i className="sound-wave">
          <b />
          <b />
          <b />
          <b />
        </i>
      </button>
      <button
        className="sound-settings-toggle"
        onClick={() => setOpen(!open)}
        aria-label={tr('Sound settings')}
        aria-expanded={open}
      >
        <SlidersHorizontal size={13} />
      </button>
      {tr(
        open && (
          <div className="sound-settings" role="group" aria-label={tr('Sound preferences')}>
            <div>
              <strong>{tr('Make yourself at home.')}</strong>
              <button onClick={() => setOpen(false)} aria-label={tr('Close sound settings')}>
                <X size={16} />
              </button>
            </div>
            <p>{tr('A quiet original score. Tactile clicks. Always your choice.')}</p>
            <label>
              {tr('Volume ')}
              <span>
                {tr(Math.round(sound.volume * 100))}
                {tr('%')}
              </span>
              <input
                type="range"
                min="0"
                max="70"
                value={sound.volume * 100}
                onChange={(event) => sound.setVolume(Number(event.target.value) / 100)}
                aria-label={tr('Sound volume')}
              />
            </label>
            <label className="sound-music-option">
              <input
                type="checkbox"
                checked={sound.music}
                onChange={(event) => sound.setMusic(event.target.checked)}
              />
              {tr(' ')}
              {tr('Background score')}
            </label>
          </div>
        ),
      )}
    </div>
  )
}

export function SoundInvitation() {
  const { enabled, toggle, unavailable } = useSound()
  return (
    <button className="sound-invitation" onClick={toggle} disabled={unavailable} data-sound="off">
      <AudioLines size={18} />
      <span>
        {tr(enabled ? 'Sound is on. Feel the story.' : 'A little sound. A different feeling.')}
      </span>
      <strong>
        {tr(enabled ? 'Mute' : 'Enable sound')}
        {tr(' ↗')}
      </strong>
    </button>
  )
}

export function SceneChime({ stage, progress }) {
  const previous = useRef(-1)
  const { cue } = useSound()
  useEffect(() => {
    if (progress > 0.03 && progress < 0.98 && previous.current !== stage) {
      previous.current = stage
      cue('chapter', stage)
    }
  }, [stage, progress, cue])
  return null
}
