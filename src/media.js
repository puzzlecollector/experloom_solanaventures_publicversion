import { useEffect, useState } from 'react'

// Some static hosts return full files for Range requests. Native playback can
// work while seeking remains disabled. A complete browser-local Blob is seekable
// without requiring a media server or a paid hosting service.
const activeDownloads = new Map()

export function acquireVideo(url) {
  let entry = activeDownloads.get(url)
  if (!entry) {
    const controller = new AbortController()
    entry = { controller, users: 0, objectURL: null, promise: null }
    // Bypass the native player's in-flight HTTP cache entry: a paused player
    // may stop reading mid-file and otherwise block this complete download.
    entry.promise = fetch(url, { signal: controller.signal, cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('The film could not be downloaded.')
        return response.blob()
      })
      .then((blob) => {
        if (!entry.users) throw new DOMException('Film left the viewport.', 'AbortError')
        if (!blob.size || !blob.type.startsWith('video/'))
          throw new Error('The film response was not video content.')
        entry.objectURL = URL.createObjectURL(blob)
        return entry.objectURL
      })
    activeDownloads.set(url, entry)
  }
  entry.users += 1
  return {
    promise: entry.promise,
    release() {
      entry.users -= 1
      if (entry.users) return
      if (activeDownloads.get(url) === entry) activeDownloads.delete(url)
      entry.controller.abort()
      if (entry.objectURL) URL.revokeObjectURL(entry.objectURL)
    },
  }
}

export function useSeekableVideoSource(videoRef, identity, enabled = true) {
  const [buffered, setBuffered] = useState(null)
  useEffect(() => {
    setBuffered(null)
    const movie = videoRef.current
    if (!enabled || !movie) return
    let disposed = false
    let timer = 0
    let download = null
    const inspect = () => {
      if (timer || download) return
      timer = window.setTimeout(() => {
        timer = 0
        if (disposed || movie.readyState < 1 || !Number.isFinite(movie.duration)) return
        const original = movie.currentSrc
        if (!original || original.startsWith('blob:') || movie.duration <= 0) return
        const seekable = movie.seekable
        if (seekable.length && seekable.end(seekable.length - 1) >= movie.duration - 0.1) return
        download = acquireVideo(original)
        download.promise
          .then((url) => {
            if (!disposed) setBuffered({ identity, url, original })
          })
          .catch(() => {
            // Keep the existing progressive playback/poster if fetching fails.
            // Native source errors still use the player's format retry path.
          })
      }, 160)
    }
    const events = ['loadedmetadata', 'loadeddata', 'durationchange', 'progress', 'seeked']
    events.forEach((event) => movie.addEventListener(event, inspect))
    inspect()
    return () => {
      disposed = true
      clearTimeout(timer)
      events.forEach((event) => movie.removeEventListener(event, inspect))
      download?.release()
    }
  }, [videoRef, identity, enabled])
  return enabled && buffered?.identity === identity ? buffered : null
}
