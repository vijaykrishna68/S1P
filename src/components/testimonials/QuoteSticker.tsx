/** The tomato quote sticker: an ink-bordered disc with a quote mark. Decorative. */
export function QuoteSticker({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span
      aria-hidden="true"
      className={`flex items-center justify-center rounded-full border-[3px] border-line-ink bg-brand-pill
        font-display font-bold leading-none text-white ${
          size === 'lg'
            ? 'size-24 pt-4 text-7xl shadow-offset'
            : 'size-12 pt-2 text-4xl shadow-offset-sm'
        }`}
    >
      &ldquo;
    </span>
  )
}
