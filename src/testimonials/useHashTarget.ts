import { useEffect, useState } from 'react'

/**
 * The page is rendered by script, so the browser cannot jump to `#id` by itself.
 * Once the fonts are in (so nothing shifts afterwards), scroll the matching
 * element into view (its scroll margin and the root scroll padding clear the
 * header), move focus to it and report it as highlighted until focus leaves.
 */
export function useHashTarget(ids: readonly string[]) {
  const [highlighted, setHighlighted] = useState<string | null>(null)

  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (!ids.includes(id)) return
    let cancelled = false
    void (document.fonts?.ready ?? Promise.resolve()).then(() => {
      if (cancelled) return
      const target = document.getElementById(id)
      if (!target) return
      // Instant: this is arriving on a page, not travelling within one.
      target.scrollIntoView({ block: 'start', behavior: 'instant' })
      target.focus({ preventScroll: true })
      setHighlighted(id)
    })
    return () => {
      cancelled = true
    }
  }, [ids])

  return { highlighted, clearHighlight: () => setHighlighted(null) }
}
