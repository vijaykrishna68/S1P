import { afterEach, describe, expect, it, vi } from 'vitest'

const submission = {
  fullName: 'Asha Rao',
  address: '12 Lake Road',
  amountPaid: 500,
  screenshot: new File(['x'], 'proof.png', { type: 'image/png' }),
  idempotencyKey: 'key-1',
}

afterEach(() => {
  vi.doUnmock('@vercel/blob/client')
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('submitDonation with the upload library loaded on demand', () => {
  it('uploads the screenshot privately, then records the donation', async () => {
    const uploadPresigned = vi.fn().mockResolvedValue({ url: 'https://blob/proof' })
    vi.doMock('@vercel/blob/client', () => ({ uploadPresigned }))
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    const { submitDonation } = await import('./donationService')

    await submitDonation(submission)

    expect(uploadPresigned).toHaveBeenCalledWith(
      expect.stringMatching(/^donations\/[0-9a-f-]+\.png$/),
      submission.screenshot,
      { access: 'private', handleUploadUrl: '/api/uploads/screenshot' },
    )
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      fullName: 'Asha Rao',
      address: '12 Lake Road',
      amountPaid: 500,
      screenshotUrl: 'https://blob/proof',
      idempotencyKey: 'key-1',
    })
  })

  it("shows the donor's usual message, and sends nothing, if the library cannot load", async () => {
    vi.doMock('@vercel/blob/client', () => {
      throw new TypeError('Failed to fetch dynamically imported module')
    })
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const { submitDonation } = await import('./donationService')

    await expect(submitDonation(submission)).rejects.toThrow(
      "We couldn't submit your confirmation. Please try again.",
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('warms up without surfacing a failed download', async () => {
    vi.doMock('@vercel/blob/client', () => {
      throw new TypeError('Failed to fetch dynamically imported module')
    })
    const { warmUpUploader } = await import('./donationService')

    expect(() => warmUpUploader()).not.toThrow()
    // An unhandled rejection would fail the run.
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
})
