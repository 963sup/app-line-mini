import type { WatchKind } from './notification-subscription-repository-watch.aggregate.ts'
import type { CollaborationReason, ThreadState } from './notification-inbox-thread.aggregate.ts'

export type CollaborationFact = {
  type: string
  repositoryId: string
  resourceKind: WatchKind
  resourceId: string
  actorId: string
  occurredAt: number
  collaborationRevision: number
  mentionedUserIds: ReadonlyArray<string>
  participantIds: ReadonlyArray<string>
  reviewRequestedId?: string
  excludedRecipientIds?: ReadonlyArray<string>
}
export type CollaborationCandidate = { recipientId: string; reason: CollaborationReason }

/** A resource collaboration stream is independent of assignment and body revision streams. */
export function applyCollaboration(
  current: ThreadState | undefined,
  fact: CollaborationFact,
  reason: CollaborationReason,
): ThreadState | undefined {
  if (current && (current.subscribed === false || fact.occurredAt < (current.subscribedSince ?? 0)))
    return current
  if ((current?.collaborationRevision ?? 0) >= fact.collaborationRevision) return current
  return {
    ...current,
    version: current?.version ?? 0,
    collaborationRevision: fact.collaborationRevision,
    resourceSubscribed: reason !== 'watch' || current?.resourceSubscribed === true,
    occurredAt: Math.max(current?.occurredAt ?? 0, fact.occurredAt),
    reason:
      !current || fact.occurredAt >= current.occurredAt ? reason : (current.reason ?? 'assignment'),
    subscribed: true,
    read: false,
    saved: current?.saved ?? false,
    done: false,
  }
}
