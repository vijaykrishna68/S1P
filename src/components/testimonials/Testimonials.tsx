import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { Container } from '../ui/Container'
import { useScrollReveal } from '../ui/useScrollReveal'
import { usePrefersReducedMotion } from '../ui/usePrefersReducedMotion'
import { TESTIMONIALS, type Testimonial } from './testimonialsData'

const AUTOPLAY_MS = 7000
// Must match --motion-duration-emphasized (360ms) in styles/tokens.css: the exit
// transition has to finish before the quotes are swapped.
const TRANSITION_MS = 360

type Phase = 'idle' | 'exiting' | 'entering'

/**
 * Display quotes (a sentence or two) get the large editorial size; long
 * testimonials (a paragraph) would be unreadably huge at that size, so they
 * drop to a reading size. Wording is never shortened. 160 characters is the
 * point where a quote stops fitting on a few lines at the large size.
 */
const LONG_QUOTE_CHARS = 160

function quoteSize(quote: string, isLead: boolean) {
  if (quote.length > LONG_QUOTE_CHARS) {
    return isLead
      ? 'text-lg leading-relaxed md:text-xl lg:text-2xl'
      : 'text-base leading-relaxed md:text-lg'
  }
  return isLead
    ? 'text-2xl leading-snug md:text-3xl lg:text-4xl'
    : 'text-xl leading-snug md:text-2xl'
}

/** The quote and its attribution: one slide's content. */
function QuoteBody({
  testimonial,
  isLead,
}: {
  testimonial: Testimonial
  isLead: boolean
}) {
  const paragraphs = testimonial.quote.split('\n\n')
  // Sized by the whole quote, so a multi-paragraph one reads as one long quote.
  const paragraphClasses = `font-display font-semibold tracking-tight text-ink ${quoteSize(
    testimonial.quote,
    isLead,
  )}`

  return (
    <>
      {isLead && (
        // The tomato quote sticker: an ink-bordered disc with a quote mark.
        <div aria-hidden="true" className="mb-6 flex items-center">
          <span
            className="flex size-12 items-center justify-center rounded-full border-[3px] border-line-ink
              bg-brand-pill pt-2 font-display text-4xl font-bold leading-none text-white shadow-offset-sm"
          >
            &ldquo;
          </span>
        </div>
      )}
      <div data-quote className="space-y-4">
        {paragraphs.map((paragraph, i) => (
          <p key={i} className={paragraphClasses}>
            {i === 0 && '“'}
            {paragraph}
            {i === paragraphs.length - 1 && '”'}
          </p>
        ))}
      </div>
      {/* Not <footer>: nested inside <blockquote> (not one of the sectioning
          elements that suppress it), it would still map to the page's
          contentinfo landmark role, creating a second "footer" alongside the
          real one. */}
      <p data-attribution className="mt-4 text-[15px] font-bold text-ink-2">
        {testimonial.attribution}
      </p>
    </>
  )
}

/**
 * Editorial crossfade, not a card carousel: outgoing quotes fade and lift
 * slightly, incoming quotes fade in from a matching offset, layout never
 * reflows: each column also holds an invisible copy of every quote in the same
 * grid cell, so it is always as tall as the tallest one. Two testimonials shown
 * together on desktop (one on mobile). See CLAUDE.md's testimonial-transition
 * note.
 *
 * Autoplay is deliberately conservative (WCAG 2.2.2): it only runs while the
 * section is on screen, pauses on hover/focus, stops for good as soon as the
 * visitor navigates by hand, and can be paused and resumed with a visible
 * control. It never runs under prefers-reduced-motion. While autoplay is
 * enabled the content is not an aria-live region (a quote changing every 7s
 * would be announced constantly); it becomes a polite one once the visitor is
 * driving.
 */
export function Testimonials() {
  const { ref: headingRef, revealProps } = useScrollReveal<HTMLHeadingElement>()
  const sectionRef = useRef<HTMLElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const swapTimeoutRef = useRef<number | undefined>(undefined)
  const reducedMotion = usePrefersReducedMotion()
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>('idle')
  const [isPlaying, setIsPlaying] = useState(true) // the visitor's intent
  // True once the visitor has pressed Play: from then on, resting the pointer or
  // focus on the section no longer pauses autoplay (the explicit control wins).
  // Cleared by Pause or by choosing a quote by hand.
  const [forcePlay, setForcePlay] = useState(false)
  const [isHovered, setIsHovered] = useState(false) // transient hover/focus pause
  const [isInView, setIsInView] = useState(false)

  const count = TESTIMONIALS.length
  const autoplayEnabled = isPlaying && !reducedMotion
  const autoplayRunning = autoplayEnabled && isInView && (forcePlay || !isHovered)

  const goTo = (nextIndex: number) => {
    const target = ((nextIndex % count) + count) % count
    if (target === index) return

    if (reducedMotion) {
      setIndex(target)
      return
    }
    if (phase !== 'idle') return

    setPhase('exiting')
    window.clearTimeout(swapTimeoutRef.current)
    swapTimeoutRef.current = window.setTimeout(() => {
      setIndex(target)
      setPhase('entering')
    }, TRANSITION_MS)
  }

  // Completes the entering → idle handoff via a forced synchronous reflow
  // instead of requestAnimationFrame. rAF only runs on an actual paint tick,
  // which real browsers throttle heavily (sometimes to a near-stop) on
  // backgrounded tabs — a transition that started right as the user tabs
  // away could get stuck invisible waiting for a frame that doesn't come.
  // Reading offsetHeight forces the browser to commit the "entering" styles
  // immediately, with no dependency on painting, so the follow-up class
  // change reliably animates instead of jumping straight to its end state.
  useEffect(() => {
    if (phase !== 'entering') return
    const node = contentRef.current
    if (!node) return
    void node.offsetHeight
    setPhase('idle')
  }, [phase])

  // Only tick while the section is on screen.
  useEffect(() => {
    const node = sectionRef.current
    if (!node) return
    const observer = new IntersectionObserver(
      ([entry]) => setIsInView(entry.isIntersecting),
      { threshold: 0.3 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  // The interval always advances from the latest index/phase without being
  // torn down and rebuilt on every change.
  const advance = useEffectEvent(() => goTo(index + 1))
  useEffect(() => {
    if (!autoplayRunning) return
    const id = window.setInterval(() => advance(), AUTOPLAY_MS)
    return () => window.clearInterval(id)
  }, [autoplayRunning])

  // Clears a pending quote swap on unmount (the handle is now actually stored).
  useEffect(() => () => window.clearTimeout(swapTimeoutRef.current), [])

  // Choosing a quote by hand ends autoplay; the pause/play control can start it
  // again.
  const choose = (target: number) => {
    setIsPlaying(false)
    setForcePlay(false)
    goTo(target)
  }

  const visible = [TESTIMONIALS[index], TESTIMONIALS[(index + 1) % count]]

  const contentClasses =
    phase === 'exiting'
      ? 'opacity-0 motion-safe:-translate-y-2'
      : phase === 'entering'
        ? 'opacity-0 motion-safe:translate-y-2'
        : 'opacity-100 translate-y-0'

  const transitionClasses =
    phase === 'entering'
      ? ''
      : `transition-[opacity,translate] duration-(--motion-duration-emphasized) ${
          phase === 'exiting' ? 'ease-exit' : 'ease-emphasized'
        }`

  return (
    <section
      ref={sectionRef}
      id="testimonials"
      className="bg-story py-16 md:py-24"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={(event) => {
        // Focus moving between controls inside the section isn't leaving it.
        if (!event.currentTarget.contains(event.relatedTarget)) setIsHovered(false)
      }}
    >
      <Container>
        <h2 ref={headingRef} className={`heading-1 reveal-item ${revealProps.className}`}>
          Voices From Our Community
        </h2>

        <div
          ref={contentRef}
          className="mt-12 grid gap-x-16 gap-y-10 md:mt-16 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:items-start"
          aria-live={autoplayEnabled ? 'off' : 'polite'}
        >
          {visible.map((testimonial, i) => (
            // One column: the invisible sizers and the visible quote share a
            // grid cell. The second column exists only from md up.
            <div key={i} className={i === 1 ? 'hidden md:grid md:pt-18' : 'grid'}>
              {TESTIMONIALS.map((sizer) => (
                <div
                  key={sizer.quote}
                  data-sizer
                  aria-hidden="true"
                  className="invisible [grid-area:1/1]"
                >
                  <QuoteBody testimonial={sizer} isLead={i === 0} />
                </div>
              ))}
              <blockquote
                key={`${index}-${i}`}
                className={`self-start [grid-area:1/1] ${contentClasses} ${transitionClasses}`}
                // The second quote follows the first by one 60ms step, except on
                // the way out, where both leave together before the swap.
                style={{
                  transitionDelay: i === 1 && phase !== 'exiting' ? '60ms' : '0ms',
                }}
              >
                <QuoteBody testimonial={testimonial} isLead={i === 0} />
              </blockquote>
            </div>
          ))}
        </div>

        {count > 1 && (
          <div className="mt-10 flex items-center gap-2">
            {/* Nine 44px dots do not fit a phone, so below sm they give way to
                previous / position / next. */}
            <div className="flex items-center gap-1 sm:hidden">
              <button
                type="button"
                onClick={() => choose(index - 1)}
                aria-label="Previous testimonial"
                className="pressable flex size-11 items-center justify-center rounded-full text-ink hover:bg-elevated"
              >
                <Icon name="arrow-left" size={20} />
              </button>
              <span className="tabular min-w-16 text-center text-[15px] font-bold text-ink">
                {index + 1} of {count}
              </span>
              <button
                type="button"
                onClick={() => choose(index + 1)}
                aria-label="Next testimonial"
                className="pressable flex size-11 items-center justify-center rounded-full text-ink hover:bg-elevated"
              >
                <Icon name="arrow-right" size={20} />
              </button>
            </div>

            <div
              className="hidden items-center gap-2 sm:flex"
              role="group"
              aria-label="Testimonials"
            >
              {/* Plain buttons with aria-current, not role="tab"/"tablist" —
                  that ARIA pattern implies arrow-key roving focus between tabs,
                  which isn't implemented here. Claiming the widget role without
                  its keyboard behavior would be worse than not claiming it. */}
              {TESTIMONIALS.map((testimonial, i) => (
                <button
                  // Attributions repeat ("Anonymous supporter"), so key by quote.
                  key={testimonial.quote}
                  type="button"
                  aria-current={i === index ? 'true' : undefined}
                  aria-label={`Show testimonial ${i + 1} of ${count}`}
                  onClick={() => choose(i)}
                  className="group flex min-h-11 min-w-11 items-center justify-center"
                >
                  {/* The visible pill stays small; the button around it meets the
                      44px touch-target minimum. Animates via `transform: scaleX`
                      (not `width`) so this never triggers layout, matching the
                      project-wide transform/opacity-only motion rule. */}
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-6 origin-left rounded-full transition-[scale,background-color] duration-(--motion-duration-standard) ease-standard ${
                      i === index
                        ? 'scale-x-100 bg-action'
                        : 'scale-x-[0.25] bg-line-strong group-hover:bg-line-ink'
                    }`}
                  />
                </button>
              ))}
            </div>

            {/* Nothing autoplays under reduced motion, so there is nothing to pause. */}
            {!reducedMotion && (
              <button
                type="button"
                onClick={() => {
                  // Pressing Play resumes autoplay even while the pointer or focus
                  // is on the section; pressing Pause stops it.
                  setIsPlaying(!isPlaying)
                  setForcePlay(!isPlaying)
                }}
                aria-label={
                  isPlaying ? 'Pause testimonial autoplay' : 'Start testimonial autoplay'
                }
                className="pressable ml-2 flex size-11 items-center justify-center rounded-full
                  text-ink hover:bg-elevated"
              >
                {isPlaying ? (
                  <Icon name="pause" size={20} />
                ) : (
                  <Icon name="play" size={20} />
                )}
              </button>
            )}
          </div>
        )}
      </Container>
    </section>
  )
}
