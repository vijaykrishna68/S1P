import { useEffect } from 'react'

/**
 * The page is rendered by script, so arriving at `/#donate` from another page
 * finds nothing to jump to and stays at the top. Once the page is rendered and
 * the fonts are in (so nothing shifts afterwards), bring the named section into
 * view. The root's scroll padding keeps it clear of the sticky header. Focus is
 * left alone.
 */
export function useScrollToHash() {
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (!id) return
    let cancelled = false
    void (document.fonts?.ready ?? Promise.resolve()).then(() => {
      if (cancelled) return
      // Instant: this is arriving on a page, not travelling within one.
      document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' })
    })
    return () => {
      cancelled = true
    }
  }, [])
}
