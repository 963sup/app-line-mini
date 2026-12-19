import { expect, it, vi } from 'vitest'
import { evaluateIssueAchievement } from '../../src/contexts/engagement/recognition/application/commands/achievement/evaluate-issue-achievement.ts'
import { discussionAnnouncementRead } from '../../src/contexts/communication/notification/application/commands/read-receipt/mark-announcement-read.ts'
import { advanceSourceReminder } from '../../src/contexts/communication/notification/domain/reminder/source-reminder.ts'
import { decideDigestSubscription } from '../../src/contexts/communication/notification/domain/daily-digest/digest-subscription.ts'
import { decideRequest } from '../../src/contexts/operations/workforce/domain/review/request-review.ts'

it('rechecks profile existence after a failed award and delegates replay to the same key', async () => {
  const event = { actorId: 'a', reason: 'completed', occurredAt: 15 }
  const award = vi
    .fn<Parameters<typeof evaluateIssueAchievement>[2]>()
    .mockRejectedValueOnce(new Error('rollback'))
    .mockResolvedValueOnce('earned')
    .mockResolvedValueOnce('already-earned')
  const run = (active: boolean) =>
    evaluateIssueAchievement(event, () => Promise.resolve(active), award)
  await expect(run(true)).rejects.toThrow('rollback')
  expect(await run(false)).toBe('not-applicable')
  expect(await run(true)).toBe('earned')
  expect(await run(true)).toBe('already-earned')
  expect(award.mock.calls).toEqual(
    Array.from({ length: 3 }, () => ['a', 'first-completed-issue', 15]),
  )
})
it('refuses a stale or withdrawn source before touching a versioned read receipt', async () => {
  const publication = {
    id: 'a',
    ownerId: 'owner',
    repositoryId: 'r',
    ownerGeneration: 3,
    version: 2,
  }
  const input = { action: 'mark', ownerGeneration: 3, version: 2 } as const
  const mark = vi.fn()
  const receipt = vi.fn(() => ({ read: () => Promise.resolve(2), mark }))
  for (const source of [
    undefined,
    { ...publication, version: 3 },
    { ...publication, ownerGeneration: 4 },
  ]) {
    const result = await discussionAnnouncementRead(input, () => Promise.resolve(source), receipt)
    expect(result.status).toBe(source ? 'conflict' : 'not-found')
  }
  expect(receipt).not.toHaveBeenCalled()
  expect(
    await discussionAnnouncementRead(input, () => Promise.resolve(publication), receipt),
  ).toEqual({ status: 'ok', read: true })
  expect(mark).not.toHaveBeenCalled()
})
it('revokes a due reminder even at version exhaustion', () => {
  const original = {
    recipientId: 'a',
    target: { kind: 'milestone', repositoryId: 'r', milestoneId: 'm' },
    identity: 'source',
    version: Number.MAX_SAFE_INTEGER,
    enabled: true,
    nextAt: 10,
    delivery: { dueOn: '2025-01-01', deliveredAt: 3, read: false },
  } as const
  expect(advanceSourceReminder(original, undefined, 9)).toEqual(original)
  expect(advanceSourceReminder(original, undefined, 10)).toEqual({
    ...original,
    enabled: false,
    nextAt: null,
    delivery: null,
  })
})
it('allows a one-version digest retry only when the recipient and notice match', () => {
  const record = {
    policy: { id: 'p', subject: 'a', expiresAt: 90_000_000 },
    digestVersion: 2,
    digest: { recipient: 'u', notice: 'n', nextAt: 10_800_000, since: 0 },
  }
  const intent = {
    action: 'conversation-set-digest',
    version: 1,
    recipient: 'u',
    notice: 'n',
    policyId: 'p',
  } as const
  expect(decideDigestSubscription(record, 'a', intent, 1)).toEqual({ status: 'ok' })
  expect(decideDigestSubscription(record, 'a', { ...intent, recipient: 'v' }, 1)).toEqual({
    status: 'conflict',
  })
  expect(decideDigestSubscription(record, 'b', intent, 1)).toEqual({ status: 'forbidden' })
})
it('separates requester and reviewer even when the requester manages the source', () => {
  const request = { subject: 'a', kind: 'leave', status: 'pending', requestedAt: 1, until: 5 }
  expect(decideRequest(request, 'approveLeave', { subject: 'a', canReview: true }, 2)).toEqual({
    status: 'forbidden',
  })
})
