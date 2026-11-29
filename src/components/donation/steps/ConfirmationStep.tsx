import { useEffect, useReducer, useRef, useState, type FormEvent } from 'react'
import { Button } from '../../ui/Button'
import { useAutoFocus } from '../../ui/useAutoFocus'
import { FormField, fieldControlClasses } from '../FormField'
import { ScreenshotUploader } from '../ScreenshotUploader'
import { useScreenshotUpload } from '../useScreenshotUpload'
import {
  RecordNotSentError,
  ScreenshotUploadError,
  submitDonation,
  UploaderLoadError,
} from '../donationService'
import { clearDraft, saveDraft } from '../confirmationDraft'
import { reloadPage } from '../reloadPage'
import {
  SUBMIT_ALERT_ID,
  SubmitFailureAlert,
  type SubmitFailure,
} from '../SubmitFailureAlert'
import {
  createInitialFormState,
  formReducer,
  validateConfirmationForm,
} from '../confirmationFormReducer'
import type { ConfirmationFormValues } from '../types'

interface ConfirmationStepProps {
  initialAmount: number
  /** Typed details carried over a reload (see confirmationDraft). */
  restoredValues?: ConfirmationFormValues
  onSuccess: () => void
}

const inputClasses = fieldControlClasses

function failureOf(error: unknown): SubmitFailure {
  if (error instanceof UploaderLoadError) return 'load'
  if (error instanceof ScreenshotUploadError) return 'upload'
  if (error instanceof RecordNotSentError) return 'record'
  return 'server'
}

// Priority order for moving focus to the first invalid field after a failed
// submit attempt — screen reader and keyboard users get taken straight to
// what needs fixing instead of having to hunt for it. See CLAUDE.md's
// accessibility-audit note.
const FIELD_FOCUS_ORDER = ['fullName', 'address', 'amountPaid', 'screenshot'] as const

/**
 * Payment done? Tell us who to thank. Never implies automatic verification
 * of the UPI transaction — the screenshot is the donor's proof of payment.
 */
export function ConfirmationStep({
  initialAmount,
  restoredValues,
  onSuccess,
}: ConfirmationStepProps) {
  const headingRef = useAutoFocus<HTMLHeadingElement>()
  const [form, dispatch] = useReducer(formReducer, initialAmount, (amount) => {
    const initial = createInitialFormState(amount)
    return restoredValues ? { ...initial, values: restoredValues } : initial
  })
  const upload = useScreenshotUpload()
  // One key per submission attempt, not per HTTP request — reused across
  // retries so the server can treat a resubmit as a no-op. See
  // donationService.ts's DonationSubmission.idempotencyKey.
  const idempotencyKeyRef = useRef<string | null>(null)
  // A screenshot already stored by an attempt whose record request went
  // unanswered: the next attempt with the same file sends only that request.
  const storedRef = useRef<{ file: File; url: string } | null>(null)
  // Set synchronously, so two presses in one frame cannot both send.
  const inFlightRef = useRef(false)
  const [failure, setFailure] = useState<SubmitFailure | null>(null)
  const [detailsNotKept, setDetailsNotKept] = useState(false)
  const [reloading, setReloading] = useState(false)
  const shownFailure = form.submission === 'error' ? failure : null

  useEffect(() => {
    // The server's own message keeps its earlier behaviour; the others move
    // focus to the alert, which has the way forward.
    if (shownFailure && shownFailure !== 'server') {
      document.getElementById(SUBMIT_ALERT_ID)?.focus()
    }
  }, [shownFailure])

  // Restored details are now in the form; the stored copy has done its job.
  useEffect(() => {
    if (restoredValues) clearDraft()
  }, [restoredValues])

  // Used by the form's submit and by "Try again".
  const submit = async () => {
    if (inFlightRef.current) return // no duplicate submissions

    const errors = validateConfirmationForm(form.values, upload.state)
    if (Object.keys(errors).length > 0) {
      dispatch({ type: 'VALIDATION_FAILED', errors })
      const firstInvalidField = FIELD_FOCUS_ORDER.find((field) => errors[field])
      const focusId =
        firstInvalidField === 'screenshot' ? 'payment-screenshot' : firstInvalidField
      if (focusId) document.getElementById(focusId)?.focus()
      return
    }
    if (upload.state.status !== 'uploaded') return // guaranteed by validation above

    idempotencyKeyRef.current ??= crypto.randomUUID()

    const file = upload.state.file
    const stored = storedRef.current?.file === file ? storedRef.current : null

    inFlightRef.current = true
    setFailure(null)
    dispatch({ type: 'SUBMIT_STARTED' })
    try {
      await submitDonation({
        fullName: form.values.fullName.trim(),
        address: form.values.address.trim(),
        amountPaid: Number(form.values.amountPaid),
        screenshot: file,
        idempotencyKey: idempotencyKeyRef.current,
        uploadedScreenshotUrl: stored?.url,
      })
      clearDraft()
      onSuccess()
    } catch (err) {
      // Reuse the stored screenshot only while the outcome is unknown. Once the
      // API has answered with an error it may have deleted it.
      storedRef.current =
        err instanceof RecordNotSentError ? { file, url: err.screenshotUrl } : null
      setFailure(failureOf(err))
      dispatch({
        type: 'SUBMIT_FAILED',
        message:
          err instanceof Error
            ? err.message
            : "We couldn't submit your confirmation. Please try again.",
      })
    } finally {
      inFlightRef.current = false
    }
  }

  const reload = () => {
    const saved = saveDraft({ amount: initialAmount, values: form.values })
    // If the details cannot be kept, say so first; a second press reloads.
    if (!saved && !detailsNotKept) {
      setDetailsNotKept(true)
      return
    }
    setReloading(true)
    reloadPage()
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void submit()
  }

  const isSubmitting = form.submission === 'submitting'

  return (
    <div>
      <h2 ref={headingRef} tabIndex={-1} className="heading-1">
        Payment done? Tell us who to thank.
      </h2>

      <form onSubmit={handleSubmit} noValidate className="mt-8 max-w-md space-y-6">
        <FormField
          id="fullName"
          label="Full Name"
          requirement="Required"
          error={form.errors.fullName}
        >
          <input
            id="fullName"
            type="text"
            autoComplete="name"
            value={form.values.fullName}
            onChange={(e) =>
              dispatch({
                type: 'FIELD_CHANGED',
                field: 'fullName',
                value: e.target.value,
              })
            }
            aria-required="true"
            aria-invalid={Boolean(form.errors.fullName)}
            aria-describedby={form.errors.fullName ? 'fullName-error' : undefined}
            placeholder="Your name"
            className={inputClasses}
          />
        </FormField>

        <FormField
          id="address"
          label="Address"
          requirement="Required"
          error={form.errors.address}
        >
          <textarea
            id="address"
            rows={3}
            autoComplete="street-address"
            value={form.values.address}
            onChange={(e) =>
              dispatch({ type: 'FIELD_CHANGED', field: 'address', value: e.target.value })
            }
            aria-required="true"
            aria-invalid={Boolean(form.errors.address)}
            aria-describedby={form.errors.address ? 'address-error' : undefined}
            placeholder="Your address"
            className={`${inputClasses} resize-none`}
          />
        </FormField>

        <FormField
          id="amountPaid"
          label="Amount Paid"
          requirement="Required"
          error={form.errors.amountPaid}
        >
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-2"
            >
              ₹
            </span>
            <input
              id="amountPaid"
              type="number"
              inputMode="numeric"
              value={form.values.amountPaid}
              onChange={(e) =>
                dispatch({
                  type: 'FIELD_CHANGED',
                  field: 'amountPaid',
                  value: e.target.value,
                })
              }
              aria-required="true"
              aria-invalid={Boolean(form.errors.amountPaid)}
              aria-describedby={form.errors.amountPaid ? 'amountPaid-error' : undefined}
              className={`${inputClasses} pl-9`}
            />
          </div>
        </FormField>

        <FormField id="payment-screenshot" label="Payment Screenshot" error={undefined}>
          <ScreenshotUploader
            state={upload.state}
            onSelectFile={upload.selectFile}
            onRemoveFile={upload.removeFile}
            formError={form.errors.screenshot}
          />
        </FormField>

        {shownFailure && (
          <SubmitFailureAlert
            failure={shownFailure}
            message={form.submissionMessage}
            detailsNotKept={detailsNotKept}
            reloading={reloading}
            onRetry={() => void submit()}
            onReload={reload}
          />
        )}

        <Button type="submit" size="lg" busy={isSubmitting} fullWidth>
          {isSubmitting ? 'Submitting…' : 'Confirm Donation'}
        </Button>
      </form>
    </div>
  )
}
