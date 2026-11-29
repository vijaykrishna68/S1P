// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { Footer } from './Footer'

describe('Footer links', () => {
  it('does not link to the testimonials page: only the homepage card does', () => {
    render(<Footer />)
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(hrefs.length).toBeGreaterThan(0)
    hrefs.forEach((href) => expect(href).not.toContain('testimonials.html'))
  })
})
