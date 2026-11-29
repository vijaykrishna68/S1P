import { useEffect, useReducer, useRef, useState, type FormEvent } from 'react'
import { Alert } from '../../ui/Alert'
import { Button } from '../../ui/Button'
import { useAutoFocus } from '../../ui/useAutoFocus'
import { FormField, fieldControlClasses } from '../FormField'
import { ScreenshotUploader } from '../ScreenshotUploader'
import { useScreenshotUpload } from '../useScreenshotUpload'
import { ScreenshotUploadError, submitDonation } from '../donationService'
import {
  createInitialFormState,
  formReducer,
  validateConfirmationForm,
} from '../confirmationFormReducer'

interface ConfirmationStepProps {
  initialAmount: number
  onSuccess: () => void
}

const inputClasses = fieldControlClasses

const UPLOAD_ALERT_ID = 'upload-error'

// Priority order for moving focus to the first invalid field after a failed
// submit attempt — screen reader and keyboard users get taken straight to
// what needs fixing instead of having to hunt for it. See CLAUDE.md's
// accessibility-audit note.
const FIELD_FOCUS_ORDER = ['fullName', 'address', 'amountPaid', 'screenshot'] as const

/**
 * Payment done? Tell us who to thank. Never implies automatic verification
 * of the UPI transaction — the screenshot is the donor's proof of payment.
 */
export function ConfirmationStep({ initialAmount, onSuccess }: ConfirmationStepProps) {
  const headingRef = useAutoFocus<HTMLHeadingElement>()
  const [form, dispatch] = useReducer(formReducer, initialAmount, createInitialFormState)
  const upload = useScreenshotUpload()
  // One key per submission attempt, not per HTTP request — reused across
  // retries so the server can treat a resubmit as a no-op. See
  // donationService.ts's DonationSubmission.idempotencyKey.
  const idempotencyKeyRef = useRef<string | null>(null)
  // The last failure was the screenshot upload, which gets its own wording and a
  // retry; every other failure keeps the server's message.
  const [uploadFailed, setUploadFailed] = useState(false)
  const showUploadError = form.submission === 'error' && uploadFailed

  useEffect(() => {
    if (showUploadError) document.getElementById(UPLOAD_ALERT_ID)?.focus()
  }, [showUploadError])

  // Used by the form's submit and by "Try again": the upload is the first thing
  // a submission does.
  const submit = async () => {
    if (form.submission === 'submitting') return // no duplicate submissions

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

    setUploadFailed(false)
    dispatch({ type: 'SUBMIT_STARTED' })
    try {
      await submitDonation({
        fullName: form.values.fullName.trim(),
        address: form.values.address.trim(),
        amountPaid: Number(form.values.amountPaid),
        screenshot: upload.state.file,
        idempotencyKey: idempotencyKeyRef.current,
      })
      onSuccess()
    } catch (err) {
      setUploadFailed(err instanceof ScreenshotUploadError)
      dispatch({
        type: 'SUBMIT_FAILED',
        message:
          err instanceof Error
            ? err.message
            : "We couldn't submit your confirmation. Please try again.",
      })
    }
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

        {showUploadError && (
          <Alert
            id={UPLOAD_ALERT_ID}
            tabIndex={-1}
            tone="error"
            title="We couldn't upload your screenshot."
            action={
              <Button variant="secondary" onClick={() => void submit()}>
                Try again
              </Button>
            }
          >
            Please check your connection and try again. Your details are still here.
          </Alert>
        )}

        {form.submission === 'error' && !uploadFailed && (
          <Alert tone="error" title="We couldn't submit your confirmation.">
            {form.submissionMessage}
          </Alert>
        )}

        <Button type="submit" size="lg" busy={isSubmitting} fullWidth>
          {isSubmitting ? 'Submitting…' : 'Confirm Donation'}
        </Button>
      </form>
    </div>
  )
}
