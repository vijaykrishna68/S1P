import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Two requests with the same idempotency key can pass the first lookup together.
 * The unique index lets only one insert; this covers what the other one does with
 * the screenshot. No database: the query chain is faked (the real constraint is
 * covered by donations.integration.test.ts).
 */
const lookups = vi.fn()
const inserted = vi.fn()
vi.mock('../../db/client.js', () => ({
  db: {
    select: () => ({ from: () => ({ where: () => ({ limit: () => lookups() }) }) }),
    insert: () => ({
      values: () => ({
        onConflictDoNothing: () => ({ returning: () => inserted() }),
      }),
    }),
  },
}))
vi.mock('./rateLimit.js', () => ({
  checkAndIncrementRateLimit: async () => true,
  MAX_DONATIONS_PER_HOUR: 10,
}))
vi.mock('./magicBytes.js', () => ({ verifyBlobIsRealImage: async () => true }))
const safeDeleteBlob = vi.fn()
vi.mock('./blobCleanup.js', () => ({ safeDeleteBlob }))

const input = {
  fullName: 'Asha Rao',
  address: '12 Lake Road',
  amountPaid: 500,
  screenshotUrl: 'https://x.blob.vercel-storage.com/proof.png',
  idempotencyKey: '3f1c2b9e-8a4d-4c1e-9b7a-2d5f6e8a1c30',
}

describe('createDonation when it loses the insert race', () => {
  beforeEach(() => {
    safeDeleteBlob.mockReset()
    inserted.mockReset().mockResolvedValue([])
    lookups.mockReset()
  })

  it('keeps the screenshot the winner recorded, when a retry carries the same one', async () => {
    const winner = { id: 'w', screenshotUrl: input.screenshotUrl }
    lookups.mockResolvedValueOnce([]).mockResolvedValueOnce([winner])
    const { createDonation } = await import('./donations.js')

    const result = await createDonation(input, '127.0.0.1')

    expect(result).toEqual({ outcome: 'duplicate', donation: winner })
    expect(safeDeleteBlob).not.toHaveBeenCalled()
  })

  it('still removes its own screenshot when the winner has a different one', async () => {
    const winner = {
      id: 'w',
      screenshotUrl: 'https://x.blob.vercel-storage.com/other.png',
    }
    lookups.mockResolvedValueOnce([]).mockResolvedValueOnce([winner])
    const { createDonation } = await import('./donations.js')

    await createDonation(input, '127.0.0.1')

    expect(safeDeleteBlob).toHaveBeenCalledWith(input.screenshotUrl)
  })
})
