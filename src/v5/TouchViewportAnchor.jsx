import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { VIEWPORT_SETTLED_EVENT } from '../viewport'

const compact = (width, height) => width <= 1000 || (width <= 1200 && height <= 600)
const landmarks = [
  'h1',
  'h2',
  'h3',
  'p',
  '.field',
  '.touch-chapters',
  '.case-background',
  '.hero-source-widget',
  '.case-console',
  '.case-copy',
  '.journey-source',
  '.journey-asset',
  '.journey-rights',
  '.settlement-party',
  '.contract-machine',
  '.registry-record',
  '.storage-layer',
  '.loop-film',
  '.loop-node',
  '.touch-belief-film',
  '.knowledge-row',
  '.page-film-copy',
  '.contribute-stage',
  '.workspace-main',
  '.cinema-scene-inner',
  '.story-sticky',
].join(',')

// Safari does not consistently anchor the visible content after orientation changes.
// Keep a nearby reading landmark across an actual width/orientation transition.
// Browser-toolbar and keyboard height changes deliberately do not trigger a jump.
export default function TouchViewportAnchor() {
  const { pathname } = useLocation()
  useEffect(() => {
    let width = innerWidth
    let height = innerHeight
    let anchor = null
    let frame = 0
    let restoreFrame = 0
    let settleTimer = 0
    let settleFrame = 0
    let rotating = false
    const notify = () => {
      cancelAnimationFrame(settleFrame)
      settleFrame = requestAnimationFrame(() =>
        window.dispatchEvent(new Event(VIEWPORT_SETTLED_EVENT)),
      )
    }
    const headerBottom = () =>
      document.querySelector('.site-header')?.getBoundingClientRect().bottom || 72
    const capture = () => {
      frame = 0
      if (
        rotating ||
        innerWidth !== width ||
        !compact(width, height) ||
        document.querySelector('dialog[open]')
      )
        return
      const top = headerBottom()
      const point = Math.min(height - 80, Math.max(top + 28, height * 0.36))
      const node = document.elementFromPoint(width / 2, point)?.closest(landmarks)
      if (!node) return
      anchor = { node, ratio: (node.getBoundingClientRect().top - top) / Math.max(1, height - top) }
    }
    const scheduleCapture = () => {
      if (!frame) frame = requestAnimationFrame(capture)
    }
    const release = () => {
      if (!rotating) return
      cancelAnimationFrame(restoreFrame)
      clearTimeout(settleTimer)
      rotating = false
      scheduleCapture()
      notify()
    }
    const resize = () => {
      const nextWidth = innerWidth
      const nextHeight = innerHeight
      const widthChanged = Math.abs(nextWidth - width) > 1
      const switched = Math.abs(nextWidth - width) > 60 && width > height !== nextWidth > nextHeight
      const preserve =
        switched &&
        compact(width, height) &&
        compact(nextWidth, nextHeight) &&
        anchor?.node.isConnected &&
        !document.querySelector('dialog[open]')
      width = nextWidth
      height = nextHeight
      if (!preserve) {
        scheduleCapture()
        if (widthChanged) notify()
        return
      }
      rotating = true
      cancelAnimationFrame(restoreFrame)
      clearTimeout(settleTimer)
      const saved = anchor
      const restore = () => {
        if (!saved.node.isConnected || document.querySelector('dialog[open]')) return
        const top = headerBottom()
        const destination = top + saved.ratio * Math.max(1, innerHeight - top)
        const delta = saved.node.getBoundingClientRect().top - destination
        if (Math.abs(delta) > 18) window.scrollBy({ top: delta, behavior: 'instant' })
      }
      restoreFrame = requestAnimationFrame(() => {
        restoreFrame = requestAnimationFrame(() => {
          restore()
          settleTimer = window.setTimeout(() => {
            restore()
            rotating = false
            capture()
            notify()
          }, 140)
        })
      })
    }
    window.addEventListener('scroll', scheduleCapture, { passive: true })
    window.addEventListener('resize', resize)
    window.addEventListener('pointerdown', release, { passive: true })
    window.addEventListener('touchstart', release, { passive: true })
    window.addEventListener('wheel', release, { passive: true })
    window.addEventListener('keydown', release)
    window.addEventListener('hashchange', release)
    scheduleCapture()
    return () => {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(restoreFrame)
      cancelAnimationFrame(settleFrame)
      clearTimeout(settleTimer)
      window.removeEventListener('scroll', scheduleCapture)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointerdown', release)
      window.removeEventListener('touchstart', release)
      window.removeEventListener('wheel', release)
      window.removeEventListener('keydown', release)
      window.removeEventListener('hashchange', release)
    }
  }, [pathname])
  return null
}
