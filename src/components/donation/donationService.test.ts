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

  it.each([
    [
      'the library cannot load',
      () => {
        throw new TypeError('Failed to fetch dynamically imported module')
      },
    ],
    [
      'the upload is refused',
      () => ({
        uploadPresigned: vi
          .fn()
          .mockRejectedValue(
            new Error('Vercel Blob: Failed to retrieve the presigned URL'),
          ),
      }),
    ],
  ])(
    'reports an upload failure, logs the cause and records nothing if %s',
    async (_, mock) => {
      vi.doMock('@vercel/blob/client', mock)
      const fetchMock = vi.fn()
      vi.stubGlobal('fetch', fetchMock)
      const log = vi.spyOn(console, 'error').mockImplementation(() => {})
      const { submitDonation, ScreenshotUploadError } = await import('./donationService')

      const error = await submitDonation(submission).catch((e: unknown) => e)

      expect(error).toBeInstanceOf(ScreenshotUploadError)
      expect(log).toHaveBeenCalledWith('Screenshot upload failed', (error as Error).cause)
      expect(fetchMock).not.toHaveBeenCalled()
      log.mockRestore()
    },
  )

  it("passes the server's own message through when recording the donation fails", async () => {
    vi.doMock('@vercel/blob/client', () => ({
      uploadPresigned: vi.fn().mockResolvedValue({ url: 'https://blob/proof' }),
    }))
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: { message: 'Too many submissions.' } }),
      }),
    )
    const { submitDonation, ScreenshotUploadError } = await import('./donationService')

    const error = await submitDonation(submission).catch((e: unknown) => e)

    expect(error).not.toBeInstanceOf(ScreenshotUploadError)
    expect((error as Error).message).toBe('Too many submissions.')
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
