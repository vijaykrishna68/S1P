// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { mockIntersectionObserver, mockReducedMotion } from '../../test/motionMocks'
import { Testimonials } from './Testimonials'
import { TESTIMONIALS } from './testimonialsData'
import dataSource from './testimonialsData.ts?raw'

const AUTOPLAY_MS = 7000
const SWAP_MS = 360

function setup(options: { reducedMotion?: boolean } = {}) {
  const motion = mockReducedMotion(options.reducedMotion ?? false)
  const viewport = mockIntersectionObserver()
  const utils = render(<Testimonials />)
  const section = utils.container.querySelector('section') as HTMLElement
  const leadQuote = () =>
    Array.from(
      utils.container.querySelector('blockquote [data-quote]')?.children ?? [],
      (p) => p.textContent,
    ).join('\n\n')
  const liveRegion = () => utils.container.querySelector('[aria-live]') as HTMLElement
  const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
  return { ...utils, motion, viewport, section, leadQuote, liveRegion, advance }
}

const quoteText = (i: number) => `“${TESTIMONIALS[i].quote}”`

describe('Testimonials autoplay lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not autoplay while the section is off screen', () => {
    const t = setup()
    t.advance(AUTOPLAY_MS * 3)
    expect(t.leadQuote()).toBe(quoteText(0))
  })

  it('advances one quote per interval while in view, crossfading through the swap', () => {
    const t = setup()
    t.viewport.setIntersecting(true)

    t.advance(AUTOPLAY_MS)
    expect(t.leadQuote()).toBe(quoteText(0)) // still fading out
    t.advance(SWAP_MS + 50)
    expect(t.leadQuote()).toBe(quoteText(1))

    t.advance(AUTOPLAY_MS)
    t.advance(SWAP_MS + 50)
    expect(t.leadQuote()).toBe(quoteText(2))
  })

  it('stops ticking when the section scrolls out of view', () => {
    const t = setup()
    t.viewport.setIntersecting(true)
    t.viewport.setIntersecting(false)
    t.advance(AUTOPLAY_MS * 3)
    expect(t.leadQuote()).toBe(quoteText(0))
  })

  it('pauses while hovered and resumes on mouse leave', () => {
    const t = setup()
    t.viewport.setIntersecting(true)

    fireEvent.mouseEnter(t.section)
    t.advance(AUTOPLAY_MS * 2)
    expect(t.leadQuote()).toBe(quoteText(0))

    fireEvent.mouseLeave(t.section)
    t.advance(AUTOPLAY_MS + SWAP_MS + 50)
    expect(t.leadQuote()).toBe(quoteText(1))
  })

  it('has a visible pause/play control that stops and restarts autoplay', () => {
    const t = setup()
    t.viewport.setIntersecting(true)

    fireEvent.click(screen.getByRole('button', { name: /pause testimonial autoplay/i }))
    t.advance(AUTOPLAY_MS * 3)
    expect(t.leadQuote()).toBe(quoteText(0))

    fireEvent.click(screen.getByRole('button', { name: /start testimonial autoplay/i }))
    t.advance(AUTOPLAY_MS + SWAP_MS + 50)
    expect(t.leadQuote()).toBe(quoteText(1))
  })

  it('ends autoplay when the visitor picks a quote by hand', () => {
    const t = setup()
    t.viewport.setIntersecting(true)

    fireEvent.click(
      screen.getByRole('button', {
        name: `Show testimonial 3 of ${TESTIMONIALS.length}`,
      }),
    )
    t.advance(SWAP_MS + 50)
    expect(t.leadQuote()).toBe(quoteText(2))

    t.advance(AUTOPLAY_MS * 3)
    expect(t.leadQuote()).toBe(quoteText(2))
    expect(
      screen.getByRole('button', { name: /start testimonial autoplay/i }),
    ).toBeInTheDocument()
  })

  it('is not a live region while autoplay is enabled, and becomes polite once stopped', () => {
    const t = setup()
    expect(t.liveRegion()).toHaveAttribute('aria-live', 'off')

    fireEvent.click(screen.getByRole('button', { name: /pause testimonial autoplay/i }))
    expect(t.liveRegion()).toHaveAttribute('aria-live', 'polite')
  })

  it('leaves no timers behind when unmounted mid-swap', () => {
    const t = setup()
    t.viewport.setIntersecting(true)
    t.advance(AUTOPLAY_MS) // swap timeout is now pending
    expect(vi.getTimerCount()).toBeGreaterThan(0)

    t.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('Testimonials under prefers-reduced-motion', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('never autoplays and offers no pause control', () => {
    const t = setup({ reducedMotion: true })
    t.viewport.setIntersecting(true)
    t.advance(AUTOPLAY_MS * 3)

    expect(t.leadQuote()).toBe(quoteText(0))
    expect(screen.queryByRole('button', { name: /testimonial autoplay/i })).toBeNull()
    expect(t.liveRegion()).toHaveAttribute('aria-live', 'polite')
  })

  it('swaps quotes directly on a dot click, with no transition timers', () => {
    const t = setup({ reducedMotion: true })
    fireEvent.click(
      screen.getByRole('button', {
        name: `Show testimonial 2 of ${TESTIMONIALS.length}`,
      }),
    )

    expect(t.leadQuote()).toBe(quoteText(1))
    expect(vi.getTimerCount()).toBe(0)
  })

  it('reacts if the setting changes while the page is open', () => {
    const t = setup()
    expect(
      screen.getByRole('button', { name: /pause testimonial autoplay/i }),
    ).toBeVisible()

    t.motion.set(true)
    expect(screen.queryByRole('button', { name: /testimonial autoplay/i })).toBeNull()
  })
})

describe('Testimonials explicit pause/play control', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const pauseButton = () =>
    screen.getByRole('button', { name: /pause testimonial autoplay/i })
  const playButton = () =>
    screen.getByRole('button', { name: /start testimonial autoplay/i })

  it('Play resumes autoplay while the pointer is over the section', () => {
    const t = setup()
    t.viewport.setIntersecting(true)
    fireEvent.mouseEnter(t.section) // the pointer rests on the section throughout

    fireEvent.click(pauseButton())
    fireEvent.click(playButton())

    t.advance(AUTOPLAY_MS + SWAP_MS + 50)
    expect(t.leadQuote()).toBe(quoteText(1))
  })

  it('Play resumes autoplay while the Play button itself has focus', () => {
    const t = setup()
    t.viewport.setIntersecting(true)

    fireEvent.click(pauseButton())
    const play = playButton()
    act(() => play.focus()) // focus inside the section is a transient pause
    expect(play).toHaveFocus()
    fireEvent.click(play)

    t.advance(AUTOPLAY_MS + SWAP_MS + 50)
    expect(t.leadQuote()).toBe(quoteText(1))
  })

  it('without pressing Play, hover still pauses the default autoplay', () => {
    const t = setup()
    t.viewport.setIntersecting(true)
    fireEvent.mouseEnter(t.section)

    t.advance(AUTOPLAY_MS * 2)
    expect(t.leadQuote()).toBe(quoteText(0))
  })

  it('an explicit Pause stops autoplay even after Play was forced', () => {
    const t = setup()
    t.viewport.setIntersecting(true)
    fireEvent.mouseEnter(t.section)

    fireEvent.click(pauseButton())
    fireEvent.click(playButton())
    fireEvent.click(pauseButton())

    t.advance(AUTOPLAY_MS * 3)
    expect(t.leadQuote()).toBe(quoteText(0))
  })

  it('choosing a quote by hand stops autoplay and clears a forced Play', () => {
    const t = setup()
    t.viewport.setIntersecting(true)
    fireEvent.mouseEnter(t.section)
    fireEvent.click(pauseButton())
    fireEvent.click(playButton())

    fireEvent.click(
      screen.getByRole('button', {
        name: `Show testimonial 2 of ${TESTIMONIALS.length}`,
      }),
    )
    t.advance(SWAP_MS + 50)
    expect(t.leadQuote()).toBe(quoteText(1))

    t.advance(AUTOPLAY_MS * 3)
    expect(t.leadQuote()).toBe(quoteText(1))
    expect(playButton()).toBeInTheDocument()
  })

  it('stops while out of view and resumes when it re-enters, even after a forced Play', () => {
    const t = setup()
    t.viewport.setIntersecting(true)
    fireEvent.mouseEnter(t.section)
    fireEvent.click(pauseButton())
    fireEvent.click(playButton())

    t.viewport.setIntersecting(false)
    t.advance(AUTOPLAY_MS * 3)
    expect(t.leadQuote()).toBe(quoteText(0))

    t.viewport.setIntersecting(true)
    t.advance(AUTOPLAY_MS + SWAP_MS + 50)
    expect(t.leadQuote()).toBe(quoteText(1))
  })

  it('offers no control and never autoplays under reduced motion, whatever the pointer does', () => {
    const t = setup({ reducedMotion: true })
    t.viewport.setIntersecting(true)
    fireEvent.mouseEnter(t.section)

    t.advance(AUTOPLAY_MS * 3)
    expect(t.leadQuote()).toBe(quoteText(0))
    expect(screen.queryByRole('button', { name: /testimonial autoplay/i })).toBeNull()
  })
})

describe('Testimonials content (consent-form submissions)', () => {
  const ATTRIBUTIONS = [
    'Muthu S.',
    'Venkat R.',
    'Anonymous supporter',
    'Vinoth E',
    'Sasikumar R.',
    'Sukumar Gopalan',
    'Anonymous supporter',
    'Dr Saravanan G.',
    'Valluru Srinivasu',
  ]
  const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/

  const lead = (container: HTMLElement) => container.querySelector('blockquote')!
  const attribution = (container: HTMLElement) =>
    lead(container).querySelector('[data-attribution]')?.textContent
  const dot = (n: number) =>
    screen.getByRole('button', { name: `Show testimonial ${n} of 9` })

  it('holds exactly these nine attributions, in order', () => {
    expect(TESTIMONIALS.map((t) => t.attribution)).toEqual(ATTRIBUTIONS)
  })

  it('reaches all nine through the dots, each with its listed attribution', () => {
    const t = setup({ reducedMotion: true })
    ATTRIBUTIONS.forEach((name, i) => {
      fireEvent.click(dot(i + 1))
      expect(t.leadQuote()).toBe(quoteText(i))
      expect(attribution(t.container)).toBe(name)
    })
    expect(screen.getAllByRole('button', { name: /^Show testimonial/ })).toHaveLength(9)
  })

  it('reaches all nine with Previous and Next, wrapping at both ends', () => {
    const t = setup({ reducedMotion: true })
    const next = screen.getByRole('button', { name: 'Next testimonial' })
    for (let i = 1; i <= 9; i++) {
      fireEvent.click(next)
      expect(t.leadQuote()).toBe(quoteText(i % 9))
      expect(screen.getByText(`${(i % 9) + 1} of 9`)).toBeInTheDocument()
    }
    fireEvent.click(screen.getByRole('button', { name: 'Previous testimonial' }))
    expect(t.leadQuote()).toBe(quoteText(8))
  })

  it('ends autoplay when Previous or Next is used', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Next testimonial' }))
    expect(
      screen.getByRole('button', { name: /start testimonial autoplay/i }),
    ).toBeInTheDocument()
  })

  it('renders the multi-paragraph quote as four paragraphs, quoted once', () => {
    const t = setup({ reducedMotion: true })
    fireEvent.click(dot(9))
    const paragraphs = lead(t.container).querySelectorAll('[data-quote] p')
    expect(paragraphs).toHaveLength(4)
    expect(paragraphs[0].textContent?.startsWith('“')).toBe(true)
    expect(paragraphs[3].textContent?.endsWith('”')).toBe(true)
    expect(t.leadQuote().match(/[“”]/g)).toHaveLength(2)
  })

  it('renders only the quotes on show, with no hidden sizer copies', () => {
    const t = setup()
    expect(t.container.querySelectorAll('[data-sizer]')).toHaveLength(0)
    expect(t.container.querySelectorAll('.invisible')).toHaveLength(0)
    expect(t.container.querySelectorAll('[data-quote]')).toHaveLength(2)
    expect(t.container.querySelectorAll('[data-attribution]')).toHaveLength(2)
  })

  it('shows no name other than the listed attributions, and no email', () => {
    const t = setup({ reducedMotion: true })
    const shown = Array.from(
      t.container.querySelectorAll('[data-attribution]'),
      (node) => node.textContent,
    )
    shown.forEach((name) => expect(ATTRIBUTIONS).toContain(name))
    expect(t.container.textContent).not.toMatch(EMAIL)

    const inSource = Array.from(
      dataSource.matchAll(/attribution: '([^']*)'/g),
      (match) => match[1],
    )
    expect(inSource).toEqual(ATTRIBUTIONS)
    expect(dataSource).not.toMatch(EMAIL)
  })
})

describe('Testimonials card links', () => {
  /** jsdom does no layout: say how tall each quote's content and box are. */
  function mockHeights(content: (quote: string) => number, box = 200) {
    const isQuote = (el: Element) => el.hasAttribute('data-quote')
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (
      this: Element,
    ) {
      return isQuote(this) ? content(this.textContent ?? '') : 0
    })
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (
      this: Element,
    ) {
      return isQuote(this) ? box : 0
    })
  }
  afterEach(() => {
    vi.restoreAllMocks()
  })

  const seeMore = () => screen.queryAllByRole('link', { name: /^See more/ })
  const dot = (n: number) =>
    screen.getByRole('button', { name: `Show testimonial ${n} of 9` })

  it('links "Read all voices" to the testimonials page', () => {
    setup()
    expect(screen.getByRole('link', { name: /read all voices/i })).toHaveAttribute(
      'href',
      '/testimonials.html',
    )
  })

  it('offers no "See more" when the quotes fit', () => {
    mockHeights(() => 200)
    const t = setup()
    expect(seeMore()).toHaveLength(0)
    expect(t.container.querySelector('[data-clipped]')).toBeNull()
  })

  it('tolerates a one pixel rounding difference', () => {
    mockHeights(() => 201)
    setup()
    expect(seeMore()).toHaveLength(0)
  })

  it('offers "See more" only on the quote that overflows, linking to its anchor', () => {
    // Only the first testimonial is "too tall".
    mockHeights((text) => (text.includes(TESTIMONIALS[0].quote) ? 400 : 100))
    const t = setup()

    expect(seeMore()).toHaveLength(1)
    const link = screen.getByRole('link', {
      name: 'See more: full testimonial from Muthu S.',
    })
    expect(link).toHaveAttribute('href', '/testimonials.html#muthu-s')
    expect(link).toHaveTextContent('See more')
    expect(t.container.querySelectorAll('[data-clipped]')).toHaveLength(1)
  })

  it('re-checks on slide change, and tells anonymous entries apart by position', () => {
    mockHeights((text) =>
      TESTIMONIALS.some((q, i) => (i === 2 || i === 6) && text.includes(q.quote))
        ? 400
        : 100,
    )
    setup({ reducedMotion: true })

    // Slide 1 shows entries 1 and 2: both fit.
    expect(seeMore()).toHaveLength(0)

    fireEvent.click(dot(3))
    expect(
      screen.getByRole('link', {
        name: 'See more: full testimonial from Anonymous supporter, 3 of 9',
      }),
    ).toHaveAttribute('href', '/testimonials.html#supporter-1')

    fireEvent.click(dot(7))
    expect(
      screen.getByRole('link', {
        name: 'See more: full testimonial from Anonymous supporter, 7 of 9',
      }),
    ).toHaveAttribute('href', '/testimonials.html#supporter-2')

    fireEvent.click(dot(4))
    expect(seeMore()).toHaveLength(0)
  })

  it('sets a short lead quote larger at every width, and a long one at reading size', () => {
    const t = setup({ reducedMotion: true })
    const leadText = () => t.container.querySelector('blockquote [data-quote]')!

    expect(TESTIMONIALS[0].quote.length).toBeLessThan(80)
    expect(leadText()).toHaveClass('font-display', 'text-2xl', 'leading-snug')
    // No narrower-screen override takes the size away again.
    expect(leadText().className).not.toMatch(/md:text-|md:leading-/)

    fireEvent.click(dot(7))
    expect(TESTIMONIALS[6].quote.length).toBeGreaterThanOrEqual(80)
    expect(leadText()).toHaveClass('text-[19px]', 'md:text-[22px]', 'max-h-[7.5em]')
    expect(leadText()).not.toHaveClass('text-2xl')
  })

  it('does the same in the second column: short larger, long at reading size', () => {
    const t = setup({ reducedMotion: true })
    const second = () => t.container.querySelectorAll('blockquote [data-quote]')[1]

    expect(TESTIMONIALS[1].quote.length).toBeLessThan(80)
    expect(second()).toHaveClass('font-display', 'text-2xl')

    fireEvent.click(dot(6)) // second column now shows entry 7, a long one
    expect(second()).toHaveClass('font-text', 'text-[17px]')
    expect(second()).not.toHaveClass('text-2xl')
  })

  it('gives every testimonial a unique slug id', () => {
    const ids = TESTIMONIALS.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    ids.forEach((id) => expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/))
    expect(ids.filter((id) => id.startsWith('supporter-'))).toEqual([
      'supporter-1',
      'supporter-2',
    ])
  })
})
