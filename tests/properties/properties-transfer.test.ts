import { expect, it, vi } from 'vitest'
import { evaluateIssueAchievement } from '../../src/contexts/engagement/application/recognition-evaluate-issue-achievement.command.ts'
import { discussionAnnouncementRead } from '../../src/contexts/communication/application/notification-mark-announcement-read.command.ts'
import { applyThreadOccurrence } from '../../src/contexts/communication/domain/notification-inbox-thread.aggregate.ts'
import { advanceSourceReminder } from '../../src/contexts/communication/domain/notification-reminder-source-reminder.entity.ts'
import { decideDigestSubscription } from '../../src/contexts/communication/domain/notification-daily-digest-digest-subscription.entity.ts'
import { decideRequest } from '../../src/contexts/operations/domain/workforce-review-request-review.policy.ts'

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

it('keeps notification streams independent while sharing the recipient subscription window', () => {
  const watch = applyThreadOccurrence(undefined, {
    stream: 'collaborationRevision',
    revision: 8,
    occurredAt: 12,
    reason: 'watch',
  })!
  expect(watch).toMatchObject({ version: 0, collaborationRevision: 8, resourceSubscribed: false })
  const saved = { ...watch, saved: true, read: true, done: true, subscribedSince: 10 }
  for (const stream of ['version', 'mentionRevision', 'collaborationRevision'] as const) {
    const event = { stream, revision: 9, occurredAt: 9, reason: 'review' } as const
    expect(applyThreadOccurrence(saved, event)).toBe(saved)
    const muted = { ...saved, subscribed: false }
    expect(applyThreadOccurrence(muted, { ...event, occurredAt: 13 })).toBe(muted)
  }
  const mention = applyThreadOccurrence(saved, {
    stream: 'mentionRevision',
    revision: 1,
    occurredAt: 11,
  })!
  expect(mention).toMatchObject({
    version: 0,
    mentionRevision: 1,
    collaborationRevision: 8,
    reason: 'watch',
    resourceSubscribed: true,
    occurredAt: 12,
    saved: true,
    read: false,
    done: false,
  })
  const event = { stream: 'version', revision: 1, occurredAt: 13 } as const
  const assigned = applyThreadOccurrence(mention, event)!
  expect(assigned).toMatchObject({ reason: 'assignment', version: 1, mentionRevision: 1 })
  expect(applyThreadOccurrence(assigned, event)).toBe(assigned)
  expect(applyThreadOccurrence(undefined, event)).not.toHaveProperty('reason')
})
