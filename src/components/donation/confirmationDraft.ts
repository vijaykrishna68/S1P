import type { ConfirmationFormValues } from './types'

/**
 * The typed confirmation details, kept across the one reload a donor may be asked
 * to make when part of the page failed to load. One sessionStorage key: it lives
 * only in this tab, never holds the screenshot, and is cleared as soon as it has
 * been restored or the donation has been submitted.
 */
export const DRAFT_KEY = 's1p:confirmation-draft'

export interface ConfirmationDraft {
  /** The amount confirmed at the first step, needed to return to the form. */
  amount: number
  values: ConfirmationFormValues
}

/** False if the browser refused to store it (storage blocked or full). */
export function saveDraft(draft: ConfirmationDraft): boolean {
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}

export function readDraft(): ConfirmationDraft | null {
  try {
    const draft = JSON.parse(window.sessionStorage.getItem(DRAFT_KEY) ?? 'null')
    const values = draft?.values
    const usable =
      Number.isFinite(draft?.amount) &&
      typeof values?.fullName === 'string' &&
      typeof values?.address === 'string' &&
      typeof values?.amountPaid === 'string'
    return usable ? { amount: draft.amount, values } : null
  } catch {
    return null
  }
}

export function clearDraft() {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY)
  } catch {
    // Storage unavailable: there is nothing to clear.
  }
}
