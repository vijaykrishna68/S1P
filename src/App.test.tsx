// @vitest-environment jsdom
import { act, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockIntersectionObserver, mockReducedMotion } from './test/motionMocks'
import App from './App'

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

describe('arriving on the home page with a section hash', () => {
  it.each(['donate', 'testimonials'])('brings #%s into view', async (id) => {
    window.location.hash = `#${id}`
    render(<App />)

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled())
    expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById(id))
    // It does not move focus: the donation step must not grab it.
    expect(document.activeElement).toBe(document.body)
  })

  it('stays at the top without a hash', async () => {
    render(<App />)
    await act(async () => {})
    expect(scrollIntoView).not.toHaveBeenCalled()
  })
})
