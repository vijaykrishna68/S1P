// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { ConfirmationStep } from './ConfirmationStep'

const uploadPresigned = vi.fn()
vi.mock('@vercel/blob/client', () => ({
  uploadPresigned: (...args: unknown[]) => uploadPresigned(...args),
}))

const RAW = 'Vercel Blob: Failed to retrieve the presigned URL'
const TITLE = "We couldn't upload your screenshot."
const BODY = 'Please check your connection and try again. Your details are still here.'

const fetchMock = vi.fn()
const log = vi.fn()

beforeEach(() => {
  uploadPresigned.mockReset()
  fetchMock.mockReset().mockResolvedValue({ ok: true })
  log.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'error').mockImplementation(log)
  URL.createObjectURL = vi.fn(() => 'blob:preview')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const choose = (file: File) =>
  fireEvent.change(document.getElementById('payment-screenshot')!, {
    target: { files: [file] },
  })

/** Fills the form, attaches a screenshot and submits. */
async function submitForm() {
  const user = userEvent.setup()
  const onSuccess = vi.fn()
  const utils = render(<ConfirmationStep initialAmount={500} onSuccess={onSuccess} />)
  await user.type(screen.getByLabelText('Full Name'), 'Asha Rao')
  await user.type(screen.getByLabelText('Address'), '12 Lake Road')
  choose(new File(['x'], 'proof.png', { type: 'image/png' }))
  await screen.findByText('Ready to submit', undefined, { timeout: 2000 })
  await user.click(screen.getByRole('button', { name: 'Confirm Donation' }))
  return { user, onSuccess, ...utils }
}

describe('ConfirmationStep — screenshot upload failure', () => {
  it('shows plain wording, none of the library text, and logs the raw error', async () => {
    const raw = new Error(RAW)
    uploadPresigned.mockRejectedValue(raw)
    const { container } = await submitForm()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(TITLE)
    expect(alert).toHaveTextContent(BODY)
    expect(container.textContent).not.toMatch(/vercel|blob|presigned|retrieve/i)
    expect(log).toHaveBeenCalledWith('Screenshot upload failed', raw)
    expect(screen.getAllByRole('alert')).toHaveLength(1)
  })

  it('moves focus to the alert and keeps the details and the file', async () => {
    uploadPresigned.mockRejectedValue(new Error(RAW))
    await submitForm()

    await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus())
    expect(screen.getByLabelText('Full Name')).toHaveValue('Asha Rao')
    expect(screen.getByLabelText('Address')).toHaveValue('12 Lake Road')
    expect(screen.getByLabelText('Amount Paid')).toHaveValue(500)
    expect(screen.getByText('proof.png')).toBeInTheDocument()
    expect(screen.getByText('Ready to submit')).toBeInTheDocument()
  })

  it('retries the upload from "Try again" with the same file, and can then succeed', async () => {
    uploadPresigned
      .mockRejectedValueOnce(new Error(RAW))
      .mockResolvedValueOnce({ url: 'https://blob/proof' })
    const { user, onSuccess } = await submitForm()

    await user.click(await screen.findByRole('button', { name: 'Try again' }))

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
    expect(uploadPresigned).toHaveBeenCalledTimes(2)
    expect(uploadPresigned.mock.calls[1][1]).toBe(uploadPresigned.mock.calls[0][1])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows the alert again, focused, if the retry fails too', async () => {
    uploadPresigned.mockRejectedValue(new Error(RAW))
    const { user } = await submitForm()

    const retry = await screen.findByRole('button', { name: 'Try again' })
    await user.click(retry)

    await waitFor(() => expect(uploadPresigned).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus())
    expect(screen.getByRole('alert')).toHaveTextContent(TITLE)
  })

  it("keeps the server's own message, without a retry button, when the upload worked", async () => {
    uploadPresigned.mockResolvedValue({ url: 'https://blob/proof' })
    fetchMock.mockResolvedValue({
      ok: false,
      json: async () => ({ error: { message: 'Too many submissions.' } }),
    })
    await submitForm()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("We couldn't submit your confirmation.")
    expect(alert).toHaveTextContent('Too many submissions.')
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })
})

describe('ConfirmationStep — our own file messages', () => {
  it.each([
    [
      new File(['x'], 'proof.gif', { type: 'image/gif' }),
      'Please upload a PNG, JPG, or WEBP image.',
    ],
    [
      new File([new Uint8Array(8 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' }),
      'Please upload an image under 8MB.',
    ],
  ])('shows them word for word (%#)', (file, message) => {
    render(<ConfirmationStep initialAmount={500} onSuccess={() => {}} />)
    choose(file)

    expect(screen.getByText(message)).toBeInTheDocument()
    expect(screen.queryByText(TITLE)).toBeNull()
    expect(uploadPresigned).not.toHaveBeenCalled()
  })
})
