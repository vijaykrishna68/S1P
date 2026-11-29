import { useCallback, useState, useSyncExternalStore } from 'react'

/**
 * Whether an element's content is taller than the box it is given, measured
 * (never guessed from character counts) and re-checked whenever the element is
 * resized or the web fonts arrive. Attach the returned ref to the clipped
 * element. A 1px tolerance absorbs sub-pixel line-height rounding.
 */
export function useIsClipped<T extends HTMLElement>() {
  const [node, setNode] = useState<T | null>(null)

  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!node) return () => {}
      let active = true
      // A font swap can change the text's height without resizing the box.
      void document.fonts?.ready.then(() => {
        if (active) onChange()
      })
      const observer =
        typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onChange)
      observer?.observe(node)
      return () => {
        active = false
        observer?.disconnect()
      }
    },
    [node],
  )

  const clipped = useSyncExternalStore(
    subscribe,
    () => (node ? node.scrollHeight - node.clientHeight > 1 : false),
    () => false,
  )

  return { ref: setNode, clipped }
}
