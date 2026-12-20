import { collectEvidence } from '../../src/contexts/communication/channel/domain/conversation/evidence.ts'
import type { Conversation } from '../../src/contexts/communication/channel/domain/conversation/conversation.ts'
import {
  checkInReceiptIntent,
  checkInReceiptStatus,
} from '../../src/contexts/operations/workforce/domain/attendance/check-in-receipt.ts'
import { expect, it, vi } from 'vitest'
import { safeParse } from 'valibot'
import { schema } from '../../src/contexts/engagement/social/contracts/operations/sponsors/sponsors.input.ts'
import { expenseClaimContract } from '../../src/contexts/operations/resource/contracts/operations/expense-claim/expense-claim.contract.ts'
import { pointsContract } from '../../src/contexts/operations/resource/contracts/operations/points/points.contract.ts'
import { setSubscriptionContract } from '../../src/contexts/communication/notification/contracts/operations/subscription/set-subscription.contract.ts'
import { resolveFileRevision } from '../../src/contexts/operations/resource/application/queries/information/read-files.ts'
import {
  sameDiscussionComment,
  sameDiscussionOpening,
} from '../../src/contexts/collaboration/repository/domain/discussion/discussion.ts'

const id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
it('requires explicit sponsor and personal expense actions', () => {
  const actor = { subject: 'u', accountId: 'u' }
  expect(safeParse(schema, { ...actor, action: 'bookmark' }).success).toBe(true)
  expect(safeParse(schema, { ...actor, action: 'save', saved: true }).success).toBe(false)
  const claim = { expectedSubject: 'u', id, title: 'A', amount: '1', currency: 'TWD' }
  expect(safeParse(expenseClaimContract.input, { ...claim, action: 'createDraft' }).success).toBe(
    true,
  )
  expect(safeParse(expenseClaimContract.input, { ...claim, action: 'saveDraft' }).success).toBe(
    false,
  )
  const review = { id, expectedSubject: 'u', submitter: 'v', version: 1 }
  expect(
    safeParse(expenseClaimContract.input, { ...review, action: 'approvePersonal' }).success,
  ).toBe(true)
  expect(
    safeParse(expenseClaimContract.input, {
      ...review,
      action: 'reviewPersonal',
      decision: 'approve',
    }).success,
  ).toBe(false)
})
it('requires an enterprise issuer even in a delegated organization', () => {
  const data = {
    action: 'read',
    userId: 'u',
    expectedSubject: 'u',
    organizationId: 'organization:' + id,
  }
  expect(safeParse(pointsContract.input, data).success).toBe(false)
  expect(
    safeParse(pointsContract.input, { ...data, enterpriseId: 'enterprise:' + id }).success,
  ).toBe(true)
})
it('requires an explicit watch policy', () => {
  const scope = { subject: 'u', repositoryId: id }
  const accepts = (data: unknown) => safeParse(setSubscriptionContract.input, data).success
  expect(accepts({ ...scope, policy: { mode: 'participating' } })).toBe(true)
  expect(accepts({ ...scope, policy: { mode: 'all' } })).toBe(true)
  expect(accepts({ ...scope, watching: true })).toBe(false)
  expect(accepts({ ...scope, policy: { mode: 'legacy-closures' } })).toBe(false)
})
it('rejects malformed file revisions before lookup', async () => {
  const lookup = vi.fn(() => Promise.resolve(undefined))
  for (const key of ['a', '../file', '0'.repeat(63), 'x'.repeat(64)])
    await resolveFileRevision(key, lookup)
  expect(lookup).not.toHaveBeenCalled()
  await resolveFileRevision('0'.repeat(64), lookup)
  expect(lookup).toHaveBeenCalledTimes(1)
})
it('requires original receipts when replaying mutable content', () => {
  const record = { repositoryId: id, categoryId: 'news', authorId: 'u', title: 'A', body: 'B' }
  const replay = (r: typeof record) =>
    sameDiscussionOpening(r, id, 'u', record, 'announcement', 'digest')
  expect(replay(record)).toBe(false)
  const original = { ...record, announcementCreationHash: 'digest', body: 'edited' }
  expect(replay(original)).toBe(true)
  expect(sameDiscussionComment(record, false, 'u', record, String)).toBe(false)
  expect(
    sameDiscussionComment({ ...record, createBodyHash: 'B' }, false, 'u', record, String),
  ).toBe(true)
})

it('rejects incomplete receipts even for the initial owner generation', () => {
  const intent = checkInReceiptIntent({ action: 'check-in' }, 0, () => 'key')
  expect(checkInReceiptStatus(intent, undefined)).toBeUndefined()
  expect(checkInReceiptStatus(intent, { fingerprint: 'key' })).toBe('conflict')
  expect(checkInReceiptStatus(intent, { ownerGeneration: 0 })).toBe('conflict')
  expect(checkInReceiptStatus(intent, intent)).toBe('ok')
  expect(checkInReceiptStatus(intent, { ...intent, ownerGeneration: 1 })).toBe('conflict')
})

it('keeps withdrawn LINE messages out of the snapshot after redelivery', () => {
  const record: Conversation = {
    policy: {
      id: 'p',
      subject: 'u',
      bindingRevision: 'r',
      resource: { kind: 'Repository', id },
      authors: ['u'],
      notice: 'notice',
      startedAt: 1,
      expiresAt: 10,
    },
    messages: [],
    evidenceSequence: 0,
    summary: null,
    revision: 0,
  }
  const message = { id: 'm', kind: 'message' as const, author: 'u', at: 2, text: 'hello' }
  const first = collectEvidence(record, [message], [], 3)
  expect(first.next.evidenceSequence).toBe(1)
  expect(first.next.messages).toHaveLength(1)
  const removed = collectEvidence(
    first.next,
    [{ kind: 'remove', id: 'm', at: 4 }, message],
    first.writes,
    5,
  )
  expect(removed.next.messages).toEqual([])
  expect(removed.writes).toEqual([{ id: 'm', removed: true }])
  expect(collectEvidence(removed.next, [message], removed.writes, 6)).toEqual({
    next: removed.next,
    writes: [],
  })
})
