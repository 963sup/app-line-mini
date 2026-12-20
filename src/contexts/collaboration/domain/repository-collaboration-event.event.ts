import type { EventFact } from '../../../core/event/event-fact.core.ts'

export type CollaborationResourceKind = 'issue' | 'pull' | 'discussion'
export type CollaborationEventType =
  | 'issue.created'
  | 'issue.commented'
  | 'issue.reopened'
  | 'discussion.created'
  | 'discussion.commented'
  | 'discussion.answered'
  | 'pull.created'
  | 'pull.review-requested'
  | 'pull.reviewed'
  | 'pull.commented'
  | 'pull.merged'

/** Immutable source occurrence; recipients and notification policy belong to Notification. */
export type CollaborationEvent = EventFact<CollaborationEventType> &
  Readonly<{
    repositoryId: string
    resourceKind: CollaborationResourceKind
    resourceId: string
    number: number
    actorId: string
    collaborationRevision: number
    mentionedUserIds: ReadonlyArray<string>
    participantIds: ReadonlyArray<string>
    reviewRequestedId?: string
  }>

/** Stable event identity for the independent, per-resource collaboration stream. */
export function collaborationEventId(
  kind: CollaborationResourceKind,
  id: string,
  revision: number,
) {
  return kind + '.' + id + '.collaboration.' + revision
}

/** Assign the source event key before publication. */
export function collaborationEvent(input: Omit<CollaborationEvent, 'id'>): CollaborationEvent {
  return {
    ...input,
    id: collaborationEventId(input.resourceKind, input.resourceId, input.collaborationRevision),
  }
}
