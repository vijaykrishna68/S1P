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

  it('reports a library that cannot load as its own failure, and records nothing', async () => {
    vi.doMock('@vercel/blob/client', () => {
      throw new TypeError('Failed to fetch dynamically imported module')
    })
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { submitDonation, UploaderLoadError } = await import('./donationService')

    const error = await submitDonation(submission).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(UploaderLoadError)
    expect(log).toHaveBeenCalledWith(
      'Upload library failed to load',
      (error as Error).cause,
    )
    expect(fetchMock).not.toHaveBeenCalled()
    log.mockRestore()
  })

  it('reports a refused upload, logs the cause and records nothing', async () => {
    vi.doMock('@vercel/blob/client', () => ({
      uploadPresigned: vi
        .fn()
        .mockRejectedValue(
          new Error('Vercel Blob: Failed to retrieve the presigned URL'),
        ),
    }))
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { submitDonation, ScreenshotUploadError } = await import('./donationService')

    const error = await submitDonation(submission).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ScreenshotUploadError)
    expect(log).toHaveBeenCalledWith('Screenshot upload failed', (error as Error).cause)
    expect(fetchMock).not.toHaveBeenCalled()
    log.mockRestore()
  })

  describe('when the screenshot is stored but the record request goes unanswered', () => {
    const uploaded = () => {
      const uploadPresigned = vi.fn().mockResolvedValue({ url: 'https://blob/proof' })
      vi.doMock('@vercel/blob/client', () => ({ uploadPresigned }))
      vi.spyOn(console, 'error').mockImplementation(() => {})
      return uploadPresigned
    }
    afterEach(() => {
      vi.restoreAllMocks()
      vi.useRealTimers()
    })

    it.each([
      ['the request fails', () => Promise.reject(new TypeError('Failed to fetch'))],
      ['a gateway times out', () => Promise.resolve(new Response('', { status: 504 }))],
      [
        'the service is unavailable',
        () => Promise.resolve(new Response('<html>', { status: 503 })),
      ],
    ])('says so, keeping the stored screenshot, when %s', async (_, answer) => {
      uploaded()
      vi.stubGlobal('fetch', vi.fn(answer))
      const { submitDonation, RecordNotSentError } = await import('./donationService')

      const error = await submitDonation(submission).catch((e: unknown) => e)

      expect(error).toBeInstanceOf(RecordNotSentError)
      expect(error).toHaveProperty('screenshotUrl', 'https://blob/proof')
      expect(console.error).toHaveBeenCalled()
    })

    it('gives up after the timeout when there is no response at all', async () => {
      uploaded()
      vi.stubGlobal(
        'fetch',
        vi.fn(
          (_: string, init: RequestInit) =>
            new Promise((_resolve, reject) => {
              init.signal!.addEventListener('abort', () =>
                reject(new DOMException('Aborted', 'AbortError')),
              )
            }),
        ),
      )
      const { submitDonation, RecordNotSentError, RECORD_TIMEOUT_MS } =
        await import('./donationService')
      vi.useFakeTimers()

      const result = submitDonation(submission).catch((e: unknown) => e)
      await vi.advanceTimersByTimeAsync(RECORD_TIMEOUT_MS)

      expect(await result).toBeInstanceOf(RecordNotSentError)
    })

    it('sends only the record request when given the stored screenshot', async () => {
      const uploadPresigned = uploaded()
      const fetchMock = vi.fn().mockResolvedValue({ ok: true })
      vi.stubGlobal('fetch', fetchMock)
      const { submitDonation } = await import('./donationService')

      await submitDonation({
        ...submission,
        uploadedScreenshotUrl: 'https://blob/stored',
      })

      expect(uploadPresigned).not.toHaveBeenCalled()
      expect(fetchMock).toHaveBeenCalledTimes(1)
      const body = JSON.parse(fetchMock.mock.calls[0][1].body)
      expect(body.screenshotUrl).toBe('https://blob/stored')
      expect(body.idempotencyKey).toBe('key-1')
      expect(body).not.toHaveProperty('uploadedScreenshotUrl')
    })
  })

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
