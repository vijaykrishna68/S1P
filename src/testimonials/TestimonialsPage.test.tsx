// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { mockIntersectionObserver, mockReducedMotion } from '../test/motionMocks'
import { TESTIMONIALS } from '../components/testimonials/testimonialsData'
import { TestimonialsPage } from './TestimonialsPage'

const scrollIntoView = vi.fn()

beforeEach(() => {
  mockReducedMotion(false)
  mockIntersectionObserver()
  scrollIntoView.mockReset()
  Element.prototype.scrollIntoView = scrollIntoView
})
afterEach(() => {
  window.location.hash = ''
})

const article = (id: string) => document.getElementById(id) as HTMLElement
const fullText = (quote: string) => `“${quote.split('\n\n').join('')}”`
const longest = [...TESTIMONIALS].sort((a, b) => b.quote.length - a.quote.length)[0]

describe('TestimonialsPage', () => {
  it('has one h1, the intro, and a count taken from the data', () => {
    render(<TestimonialsPage />)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Voices from our community' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(`${TESTIMONIALS.length} supporters on why they give.`),
    ).toBeInTheDocument()
  })

  it('shows every testimonial in full, each as an article with its id', () => {
    const { container } = render(<TestimonialsPage />)
    expect(container.querySelectorAll('article')).toHaveLength(TESTIMONIALS.length)
    TESTIMONIALS.forEach((t) => {
      const node = article(t.id)
      expect(node.tagName).toBe('ARTICLE')
      expect(node).toHaveAttribute('tabindex', '-1')
      expect(node.querySelector('blockquote')?.textContent).toBe(fullText(t.quote))
      expect(node.querySelector('[data-attribution]')?.textContent).toBe(t.attribution)
    })
  })

  it('features the longest testimonial first, and keeps data order after it', () => {
    const { container } = render(<TestimonialsPage />)
    const ids = Array.from(container.querySelectorAll('article'), (a) => a.id)
    expect(ids[0]).toBe(longest.id)
    expect(ids.slice(1)).toEqual(
      TESTIMONIALS.filter((t) => t !== longest).map((t) => t.id),
    )
    expect(article(longest.id).querySelectorAll('blockquote p')).toHaveLength(4)
  })

  it('attributes the anonymous entries as "Anonymous supporter"', () => {
    render(<TestimonialsPage />)
    expect(screen.getAllByText('Anonymous supporter')).toHaveLength(2)
    for (const id of ['supporter-1', 'supporter-2']) {
      expect(article(id).querySelector('[data-attribution]')?.textContent).toBe(
        'Anonymous supporter',
      )
    }
  })

  it('has no carousel controls', () => {
    render(<TestimonialsPage />)
    expect(screen.queryByRole('button', { name: /testimonial/i })).toBeNull()
  })

  it('offers the way back and the way to contribute', () => {
    render(<TestimonialsPage />)
    const hrefs = (name: string) =>
      screen.getAllByRole('link', { name }).map((a) => a.getAttribute('href'))
    expect(hrefs('Back to home')).toEqual(['/#testimonials', '/'])
    expect(hrefs('Contribute now')).toEqual(['/#donate'])
    expect(screen.getByRole('heading', { name: 'Add your slice' })).toBeInTheDocument()
  })

  it('scrolls to, focuses and highlights the article named in the hash', async () => {
    window.location.hash = '#supporter-2'
    render(<TestimonialsPage />)

    await waitFor(() => expect(article('supporter-2')).toHaveFocus())
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'instant' })
    expect(scrollIntoView.mock.contexts[0]).toBe(article('supporter-2'))
    expect(article('supporter-2')).toHaveAttribute('data-highlight')

    act(() => void fireEvent.blur(article('supporter-2')))
    expect(article('supporter-2')).not.toHaveAttribute('data-highlight')
  })

  it('ignores a hash that names no testimonial', async () => {
    window.location.hash = '#nobody'
    render(<TestimonialsPage />)
    await act(async () => {})
    expect(scrollIntoView).not.toHaveBeenCalled()
    expect(document.querySelector('[data-highlight]')).toBeNull()
  })
})
