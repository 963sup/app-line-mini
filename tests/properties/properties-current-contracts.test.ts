import { collectEvidence } from '../../src/contexts/communication/domain/channel-conversation-evidence.service.ts'
import type { Conversation } from '../../src/contexts/communication/domain/channel-conversation.aggregate.ts'
import {
  checkInReceiptIntent,
  checkInReceiptStatus,
} from '../../src/contexts/operations/domain/workforce-attendance-check-in-receipt.vo.ts'
import { expect, it, vi } from 'vitest'
import { safeParse } from 'valibot'
import { schema } from '../../src/contexts/engagement/contracts/social-sponsors-input.schema.ts'
import { expenseClaimContract } from '../../src/contexts/operations/contracts/resource-expense-claim-expense-claim.contract.ts'
import { pointsContract } from '../../src/contexts/operations/contracts/resource-points-points.contract.ts'
import { setSubscriptionContract } from '../../src/contexts/communication/contracts/notification-subscription-set-subscription.contract.ts'
import { resolveFileRevision } from '../../src/contexts/operations/application/resource-read-files.query.ts'
import {
  changeDiscussionComment,
  sameDiscussionComment,
  sameDiscussionOpening,
} from '../../src/contexts/collaboration/domain/repository-discussion.aggregate.ts'
import { changeIssueComment } from '../../src/contexts/collaboration/domain/repository-issue.aggregate.ts'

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

it('keeps comment authorship, moderator removal and versions authoritative in both sources', () => {
  const current = { authorId: 'u', version: 1 }
  const open = { version: 1, closed: false, question: true, answerId: null }
  const edit = {
    action: 'edit-comment',
    commentId: 'c',
    expectedVersion: 1,
    body: ' text ',
  } as const
  const remove = { ...edit, action: 'delete-comment' } as const
  const moderate = { ...edit, action: 'moderate-comment' } as const
  for (const change of [
    changeIssueComment,
    (...args: Parameters<typeof changeIssueComment>) => changeDiscussionComment(open, ...args),
  ]) {
    expect(change(current, 'u', edit)).toEqual({ version: 2, body: 'text' })
    expect(change(current, 'u', remove)).toEqual({
      version: 2,
      body: '',
      deleted: true,
      deletedBy: 'u',
      moderated: false,
    })
    expect(change(current, 'v', moderate, true)).toEqual({
      version: 2,
      body: '',
      deleted: true,
      deletedBy: 'v',
      moderated: true,
    })
    expect(change(current, 'v', edit, true)).toBeUndefined()
    expect(change(current, 'v', remove, true)).toBeUndefined()
    expect(change(current, 'v', moderate)).toBeUndefined()
    expect(change(current, 'u', moderate, true)).toBeUndefined()
    expect(change({ ...current, deleted: true }, 'u', edit)).toBeUndefined()
    expect(change({ ...current, version: 2 }, 'u', edit)).toBeUndefined()
    const max = Number.MAX_SAFE_INTEGER
    expect(
      change({ ...current, version: max }, 'u', { ...edit, expectedVersion: max }),
    ).toBeUndefined()
  }
  expect(changeDiscussionComment({ ...open, closed: true }, current, 'u', edit)).toBeUndefined()
  expect(changeDiscussionComment({ ...open, answerId: 'c' }, current, 'u', edit)).toBeUndefined()
  for (const body of [' ', 'x'.repeat(8193)]) {
    expect(() => changeIssueComment(current, 'u', { ...edit, body })).toThrow()
    expect(changeDiscussionComment(open, current, 'u', { ...edit, body })).toBeUndefined()
  }
  const body = 'x'.repeat(8192)
  expect(() => changeIssueComment(current, 'u', { ...edit, body: ' ' + body })).toThrow()
  expect(changeDiscussionComment(open, current, 'u', { ...edit, body: ' ' + body })).toEqual({
    version: 2,
    body,
  })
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
