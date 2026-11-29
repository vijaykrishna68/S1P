import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'

/**
 * Why the last submission failed:
 * - `load`: the upload library did not download; only a reload helps.
 * - `upload`: the screenshot did not reach storage.
 * - `record`: it did, but the request recording the donation got no answer.
 * - `server`: the API answered with its own message.
 */
export type SubmitFailure = 'load' | 'upload' | 'record' | 'server'

export const SUBMIT_ALERT_ID = 'submit-error'

interface SubmitFailureAlertProps {
  failure: SubmitFailure
  /** The API's message, shown only for `server`. */
  message?: string
  /** The browser refused to store the typed details before a reload. */
  detailsNotKept: boolean
  reloading: boolean
  onRetry: () => void
  onReload: () => void
}

export function SubmitFailureAlert({
  failure,
  message,
  detailsNotKept,
  reloading,
  onRetry,
  onReload,
}: SubmitFailureAlertProps) {
  if (failure === 'server') {
    return (
      <Alert tone="error" title="We couldn't submit your confirmation.">
        {message}
      </Alert>
    )
  }

  const shared = { id: SUBMIT_ALERT_ID, tabIndex: -1, tone: 'error' as const }
  const retry = (
    <Button variant="secondary" onClick={onRetry}>
      Try again
    </Button>
  )

  if (failure === 'load') {
    return (
      <Alert
        {...shared}
        title="Part of this page didn't load."
        action={
          <Button variant="secondary" onClick={onReload} busy={reloading}>
            Reload page
          </Button>
        }
      >
        {detailsNotKept
          ? "Your browser wouldn't let us keep your details. Note them down, then reload the page."
          : "Reload the page to finish uploading. Your details will be kept. You'll need to choose your screenshot again."}
      </Alert>
    )
  }

  if (failure === 'record') {
    return (
      <Alert {...shared} title="We couldn't send your details." action={retry}>
        Your screenshot is uploaded. Check your connection and try again — nothing has
        been lost.
      </Alert>
    )
  }

  return (
    <Alert {...shared} title="We couldn't upload your screenshot." action={retry}>
      Please check your connection and try again. Your details are still here.
    </Alert>
  )
}
