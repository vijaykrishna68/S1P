// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { mockIntersectionObserver, mockReducedMotion } from '../../../test/motionMocks'
import { DRAFT_KEY } from '../confirmationDraft'
import { DonationSection } from '../DonationSection'
import { ConfirmationStep } from './ConfirmationStep'

const uploadPresigned = vi.fn()
const loadUploader = vi.fn()
vi.mock('../uploader', () => ({ loadUploader: () => loadUploader() }))
const reloadPage = vi.fn()
vi.mock('../reloadPage', () => ({ reloadPage: () => reloadPage() }))

const fetchMock = vi.fn()
const OK = { ok: true }
const offline = () => Promise.reject(new TypeError('Failed to fetch'))

const RECORD_TITLE = "We couldn't send your details."
const RECORD_BODY =
  'Your screenshot is uploaded. Check your connection and try again — nothing has been lost.'
const LOAD_TITLE = "Part of this page didn't load."
const LOAD_BODY =
  "Reload the page to finish uploading. Your details will be kept. You'll need to choose your screenshot again."

beforeEach(() => {
  mockReducedMotion(false)
  mockIntersectionObserver()
  uploadPresigned.mockReset().mockResolvedValue({ url: 'https://blob/proof' })
  loadUploader.mockReset().mockResolvedValue({
    uploadPresigned: (...args: unknown[]) => uploadPresigned(...args),
  })
  reloadPage.mockReset()
  fetchMock.mockReset().mockResolvedValue(OK)
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  URL.createObjectURL = vi.fn(() => 'blob:preview')
  URL.revokeObjectURL = vi.fn()
  window.sessionStorage.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const choose = (name = 'proof.png') =>
  fireEvent.change(document.getElementById('payment-screenshot')!, {
    target: { files: [new File(['x'], name, { type: 'image/png' })] },
  })
const ready = () => screen.findByText('Ready to submit', undefined, { timeout: 2000 })
const confirm = () => screen.getByRole('button', { name: 'Confirm Donation' })
const sent = () => fetchMock.mock.calls.map((call) => JSON.parse(call[1].body))

async function fillAndSubmit() {
  const user = userEvent.setup()
  const onSuccess = vi.fn()
  const utils = render(<ConfirmationStep initialAmount={500} onSuccess={onSuccess} />)
  await user.type(screen.getByLabelText('Full Name'), 'Asha Rao')
  await user.type(screen.getByLabelText('Address'), '12 Lake Road')
  choose()
  await ready()
  await user.click(confirm())
  return { user, onSuccess, ...utils }
}

describe('the record request goes unanswered', () => {
  it('shows plain wording, focuses the alert and keeps the details', async () => {
    fetchMock.mockImplementation(offline)
    const { container } = await fillAndSubmit()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(RECORD_TITLE)
    expect(alert).toHaveTextContent(RECORD_BODY)
    expect(container.textContent).not.toMatch(/failed to fetch|typeerror/i)
    await waitFor(() => expect(alert).toHaveFocus())
    expect(screen.getByLabelText('Full Name')).toHaveValue('Asha Rao')
    expect(screen.getByText('proof.png')).toBeInTheDocument()
    expect(console.error).toHaveBeenCalledWith(
      'Recording the donation failed',
      expect.any(TypeError),
    )
  })

  it('retries only the record request, with the same screenshot and key', async () => {
    fetchMock.mockImplementationOnce(offline).mockResolvedValue(OK)
    const { user, onSuccess } = await fillAndSubmit()

    await user.click(await screen.findByRole('button', { name: 'Try again' }))

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(uploadPresigned).toHaveBeenCalledTimes(1)
    expect(sent()).toHaveLength(2)
    expect(sent()[1]).toEqual(sent()[0])
  })

  it('reuses them through repeated failures, from either button', async () => {
    fetchMock.mockImplementation(offline)
    const { user } = await fillAndSubmit()

    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    await screen.findByRole('button', { name: 'Try again' })
    await user.click(confirm())
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))

    expect(uploadPresigned).toHaveBeenCalledTimes(1)
    expect(new Set(sent().map((b) => b.idempotencyKey)).size).toBe(1)
    expect(new Set(sent().map((b) => b.screenshotUrl)).size).toBe(1)
  })

  it('sends one record at a time however often the buttons are pressed', async () => {
    fetchMock.mockImplementationOnce(offline)
    await fillAndSubmit()
    const retry = await screen.findByRole('button', { name: 'Try again' })
    let answer!: (value: typeof OK) => void
    fetchMock.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
    const form = document.querySelector('form')!

    // Several presses before React can re-render.
    act(() => {
      retry.click()
      retry.click()
      fireEvent.submit(form)
      fireEvent.submit(form)
    })
    fireEvent.submit(form) // and again while it is pending

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await act(async () => answer(OK))
  })

  it('uploads again if the donor chooses a different file, under the same key', async () => {
    fetchMock.mockImplementationOnce(offline).mockResolvedValue(OK)
    uploadPresigned
      .mockResolvedValueOnce({ url: 'https://blob/first' })
      .mockResolvedValueOnce({ url: 'https://blob/second' })
    const { user, onSuccess } = await fillAndSubmit()
    await screen.findByRole('alert')

    choose('other.png')
    await screen.findByText('other.png', undefined, { timeout: 2000 })
    await ready()
    await user.click(confirm())

    await waitFor(() => expect(onSuccess).toHaveBeenCalled())
    expect(sent()[1].screenshotUrl).toBe('https://blob/second')
    expect(sent()[1].idempotencyKey).toBe(sent()[0].idempotencyKey)
  })

  it("shows the API's own message, and uploads afresh next time", async () => {
    fetchMock
      .mockImplementationOnce(offline)
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ error: { message: 'Please enter your address.' } }),
      })
      .mockResolvedValue(OK)
    const { user, onSuccess } = await fillAndSubmit()

    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    await screen.findByText('Please enter your address.')
    expect(screen.getByRole('alert')).toHaveTextContent(
      "We couldn't submit your confirmation.",
    )
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()

    await user.click(confirm())
    await waitFor(() => expect(onSuccess).toHaveBeenCalled())
    expect(uploadPresigned).toHaveBeenCalledTimes(2)
  })
})

describe('the upload library does not download', () => {
  beforeEach(() => {
    loadUploader.mockRejectedValue(
      new TypeError('Failed to fetch dynamically imported module'),
    )
  })

  it('offers a reload, with focus on the alert, and reloads only when asked', async () => {
    const { container } = await fillAndSubmit()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(LOAD_TITLE)
    expect(alert).toHaveTextContent(LOAD_BODY)
    expect(container.textContent).not.toMatch(/dynamically imported/i)
    await waitFor(() => expect(alert).toHaveFocus())
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
    expect(reloadPage).not.toHaveBeenCalled()
    expect(window.sessionStorage.length).toBe(0)
  })

  it('saves the typed details, without the file, then reloads once', async () => {
    const { user } = await fillAndSubmit()

    await user.dblClick(await screen.findByRole('button', { name: 'Reload page' }))

    expect(reloadPage).toHaveBeenCalledTimes(1)
    expect(window.sessionStorage.length).toBe(1)
    expect(JSON.parse(window.sessionStorage.getItem(DRAFT_KEY)!)).toEqual({
      amount: 500,
      values: { fullName: 'Asha Rao', address: '12 Lake Road', amountPaid: '500' },
    })
  })

  it('says so before reloading if the browser will not keep the details', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    const { user } = await fillAndSubmit()
    const reload = await screen.findByRole('button', { name: 'Reload page' })

    await user.click(reload)
    expect(reloadPage).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Note them down')

    await user.click(reload)
    expect(reloadPage).toHaveBeenCalledTimes(1)
  })
})

describe('after the reload', () => {
  const draft = {
    amount: 500,
    values: { fullName: 'Asha Rao', address: '12 Lake Road', amountPaid: '450' },
  }

  it('returns to the form with the saved details, then clears them', async () => {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    render(<DonationSection />)

    expect(
      screen.getByRole('heading', { name: /tell us who to thank/i }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Full Name')).toHaveValue('Asha Rao')
    expect(screen.getByLabelText('Address')).toHaveValue('12 Lake Road')
    expect(screen.getByLabelText('Amount Paid')).toHaveValue(450)
    expect(screen.getByText('Upload payment screenshot')).toBeInTheDocument()
    await waitFor(() => expect(window.sessionStorage.getItem(DRAFT_KEY)).toBeNull())
    expect(reloadPage).not.toHaveBeenCalled()
  })

  it('does not bring the details back for the next donation', async () => {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    const user = userEvent.setup()
    render(<DonationSection />)
    choose()
    await ready()
    await user.click(confirm())
    await user.click(await screen.findByRole('button', { name: 'Back to Home' }))

    await user.type(screen.getByLabelText('Amount'), '500')
    await user.click(screen.getByRole('button', { name: 'Continue to Payment' }))
    await user.click(screen.getByRole('button', { name: /i.ve paid/i }))

    expect(screen.getByLabelText('Full Name')).toHaveValue('')
    expect(window.sessionStorage.length).toBe(0)
  })

  it.each(['not json', '{"amount":"500"}', 'null'])(
    'starts normally if the saved value is unusable (%s)',
    (stored) => {
      window.sessionStorage.setItem(DRAFT_KEY, stored)
      render(<DonationSection />)
      expect(screen.getByLabelText('Amount')).toBeInTheDocument()
    },
  )
})
