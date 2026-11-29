import { Icon } from '../ui/Icon'
import { QuoteSticker } from './QuoteSticker'
import { QuoteText } from './QuoteText'
import { useIsClipped } from './useIsClipped'
import {
  ANONYMOUS_ATTRIBUTION,
  SHORT_QUOTE_CHARS,
  type Testimonial,
} from './testimonialsData'

interface QuoteSlideProps {
  testimonial: Testimonial
  /** 1-based place in the data, used to tell anonymous entries apart. */
  position: number
  count: number
  isLead: boolean
}

// One reading size per column. The line height is in em, so a clip height in
// whole lines is exact: lead 5 lines on phones and 6 from md, second quote 7. A
// paragraph break is exactly one blank line, which keeps the grid.
const TEXT = {
  lead:
    'font-display font-semibold text-[19px] leading-[1.5] md:text-[22px] ' +
    'max-h-[7.5em] md:max-h-[9em] space-y-[1.5em]',
  second:
    'font-text font-medium text-[17px] leading-[1.6] max-h-[11.2em] space-y-[1.6em]',
  // Short quotes are set larger at every width, like the Voices wall. Their clip
  // heights are the reading text's, in pixels, so the card does not grow:
  // 5 x 19px x 1.5 on phones, 6 x 22px x 1.5 from md, 7 x 17px x 1.6 second.
  leadShort:
    'font-display font-semibold text-2xl leading-snug max-h-[142.5px] md:max-h-[198px]',
  secondShort: 'font-display font-semibold text-2xl leading-snug max-h-[190.4px]',
}

// The last two lines fade out. A mask on the text itself, so it works on any
// ground.
const FADE = {
  lead: '[mask-image:linear-gradient(to_bottom,black_calc(100%-3em),transparent)]',
  second: '[mask-image:linear-gradient(to_bottom,black_calc(100%-3.2em),transparent)]',
}

// The whole slide has one height: the clipped text, the 44px "See more" row and
// the attribution (16px gap + 24px line). A short quote sits at the top, with its
// attribution directly under it.
const HEIGHT = {
  lead: 'h-[calc(19px*1.5*5+84px)] md:h-[calc(22px*1.5*6+84px)]',
  second: 'h-[calc(17px*1.6*7+84px)]',
}

export function QuoteSlide({ testimonial, position, count, isLead }: QuoteSlideProps) {
  const { ref, clipped } = useIsClipped<HTMLDivElement>()
  const kind = isLead ? 'lead' : 'second'
  const { id, quote, attribution } = testimonial
  const textKind = quote.length < SHORT_QUOTE_CHARS ? (`${kind}Short` as const) : kind
  // Starts with the visible words, so voice control can use them (WCAG 2.5.3).
  const linkName =
    attribution === ANONYMOUS_ATTRIBUTION
      ? `See more: full testimonial from ${attribution}, ${position} of ${count}`
      : `See more: full testimonial from ${attribution}`

  return (
    <>
      {isLead && (
        <div className="mb-6 flex">
          <QuoteSticker />
        </div>
      )}
      <div data-slide className={HEIGHT[kind]}>
        <div
          ref={ref}
          data-quote
          data-clipped={clipped || undefined}
          className={`overflow-hidden text-ink ${TEXT[textKind]} ${clipped ? FADE[kind] : ''}`}
        >
          <QuoteText quote={quote} />
        </div>
        {clipped && (
          <a
            href={`/testimonials.html#${id}`}
            aria-label={linkName}
            className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-bold text-ink
              decoration-highlight decoration-2 underline-offset-4 hover:underline"
          >
            See more
            <Icon name="arrow-right" size={16} />
          </a>
        )}
        {/* Not <footer>: nested inside <blockquote> it would still map to the
            page's contentinfo landmark, a second "footer". */}
        <p data-attribution className="mt-4 text-[15px] font-bold leading-6 text-ink-2">
          {attribution}
        </p>
      </div>
    </>
  )
}
