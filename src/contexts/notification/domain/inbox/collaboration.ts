import type { WatchKind } from '../subscription/repository-watch.ts'
import type { ThreadState, CollaborationReason } from './thread.ts'

export type CollaborationFact = {
  type: string
  repositoryId: string
  resourceKind: WatchKind
  resourceId: string
  actorId: string
  occurredAt: number
  collaborationRevision: number
  mentionedUserIds: readonly string[]
  participantIds: readonly string[]
  reviewRequestedId?: string
  excludedRecipientIds?: readonly string[]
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
    resourceSubscribed:
      reason !== 'watch' || (current !== undefined && current.resourceSubscribed !== false),
    occurredAt: Math.max(current?.occurredAt ?? 0, fact.occurredAt),
    reason:
      !current || fact.occurredAt >= current.occurredAt ? reason : (current.reason ?? 'assignment'),
    subscribed: true,
    read: false,
    saved: current?.saved ?? false,
    done: false,
  }
}
