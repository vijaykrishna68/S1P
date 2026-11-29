import { loadUploader } from './uploader'

/** The one message for any failure that has no better one from the server. */
const SUBMIT_FAILED = "We couldn't submit your confirmation. Please try again."

/** How long to wait for the record request before treating it as unanswered. */
export const RECORD_TIMEOUT_MS = 30_000

/** Gateway answers that carry no verdict from this app's API. */
const NO_ANSWER_STATUSES = [408, 502, 503, 504]

// The messages of these three errors are for developers; the donor is shown
// plain wording instead (see SubmitFailureAlert).

/** The upload library itself did not download, so nothing was attempted. */
export class UploaderLoadError extends Error {
  constructor(cause: unknown) {
    super('Upload library failed to load', { cause })
    this.name = 'UploaderLoadError'
  }
}

/**
 * The screenshot is stored, but the request recording the donation got no
 * answer, so it may or may not have been recorded. Carries the stored
 * screenshot so a retry can send only the record request.
 */
export class RecordNotSentError extends Error {
  readonly screenshotUrl: string

  constructor(screenshotUrl: string, cause: unknown) {
    super('Recording the donation failed', { cause })
    this.name = 'RecordNotSentError'
    this.screenshotUrl = screenshotUrl
  }
}

/** The screenshot never reached storage: the request for an upload URL or the
 * transfer itself failed. */
export class ScreenshotUploadError extends Error {
  constructor(cause: unknown) {
    super('Screenshot upload failed', { cause })
    this.name = 'ScreenshotUploadError'
  }
}

/** Fetches the upload library ahead of need, so that submitting does not depend
 * on a download at that moment. Failure is silent: submit tries again. */
export function warmUpUploader() {
  void loadUploader().catch(() => {})
}

export interface DonationSubmission {
  fullName: string
  address: string
  amountPaid: number
  screenshot: File
  /**
   * Generated once per confirmation-form submission attempt (see
   * ConfirmationStep), not per HTTP request — a retry of the same attempt
   * reuses it, which is what lets the server treat a network/double-click
   * retry as a no-op instead of a duplicate donation. See CLAUDE.md's
   * idempotency note.
   */
  idempotencyKey: string
  /** Set on a retry whose screenshot is already stored: nothing is uploaded. */
  uploadedScreenshotUrl?: string
}

function notSent(screenshotUrl: string, cause: unknown): never {
  console.error('Recording the donation failed', cause)
  throw new RecordNotSentError(screenshotUrl, cause)
}

/** Uploads the screenshot to private storage and returns its URL. */
async function uploadScreenshot(screenshot: File): Promise<string> {
  const extension = SCREENSHOT_EXTENSION_BY_TYPE[screenshot.type] ?? 'bin'
  // Randomly generated, never derived from the donor's original filename —
  // see CLAUDE.md's upload-handling note on why donor input never becomes a
  // storage path.
  const pathname = `donations/${crypto.randomUUID()}.${extension}`

  // Neither a module-loading error nor a library error may reach the donor.
  const { uploadPresigned } = await loadUploader().catch((error: unknown) => {
    console.error('Upload library failed to load', error)
    throw new UploaderLoadError(error)
  })

  try {
    const blob = await uploadPresigned(pathname, screenshot, {
      access: 'private',
      handleUploadUrl: '/api/uploads/screenshot',
    })
    return blob.url
  } catch (error) {
    console.error('Screenshot upload failed', error)
    throw new ScreenshotUploadError(error)
  }
}

const SCREENSHOT_EXTENSION_BY_TYPE: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

interface ApiErrorBody {
  error?: { message?: string }
}

/**
 * Real submission boundary, replacing the earlier mocked delay — see
 * CLAUDE.md's backend-boundary note. The signature above is unchanged from
 * the mock, so nothing above this function (the reducers, ConfirmationStep)
 * needed to change at all.
 *
 * Uploads the screenshot directly to Vercel Blob from the browser (bypassing
 * this app's own serverless functions, which have a request-body size limit
 * well under the 8MB this app allows), then submits the donation metadata
 * with the resulting Blob URL.
 */
export async function submitDonation(submission: DonationSubmission): Promise<void> {
  const screenshotUrl =
    submission.uploadedScreenshotUrl ?? (await uploadScreenshot(submission.screenshot))

  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(), RECORD_TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch('/api/donations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: submission.fullName,
        address: submission.address,
        amountPaid: submission.amountPaid,
        screenshotUrl,
        idempotencyKey: submission.idempotencyKey,
      }),
      signal: timeout.signal,
    })
  } catch (error) {
    notSent(screenshotUrl, error)
  } finally {
    clearTimeout(timer)
  }

  if (!response.ok) {
    const body: ApiErrorBody | null = await response.json().catch(() => null)
    if (body?.error?.message) throw new Error(body.error.message)
    if (NO_ANSWER_STATUSES.includes(response.status)) {
      notSent(screenshotUrl, new Error(`HTTP ${response.status}`))
    }
    throw new Error(SUBMIT_FAILED)
  }
}
