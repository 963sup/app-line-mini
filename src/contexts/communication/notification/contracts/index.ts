import type { CollaborationReason } from '../domain/inbox/thread.ts'
import type { RepositoryItemLocation } from '../../../../core/resource/location.ts'
import type { CursorContinuation, CursorInput } from '../../../../core/query/cursor.ts'
import type { InboxCursor, InboxFilter, InboxSort } from './inbox-cursor.ts'

export { decideDigestSubscription } from '../domain/daily-digest/digest-subscription.ts'
export { dueDigestItems } from '../domain/daily-digest/digest-items.ts'
export { digestDay } from '../domain/daily-digest/digest-window.ts'
export { watchKinds, changeWatch } from '../domain/subscription/repository-watch.ts'

export type ReadInbox = (filter?: InboxFilter) => Promise<InboxPage>

export { applyCollaboration } from '../domain/inbox/collaboration.ts'
export type { CollaborationCandidate, CollaborationFact } from '../domain/inbox/collaboration.ts'

export type { CollaborationDependencies } from '../application/ports/out/inbox/collaboration.ts'
export { applyAssignment, applyMention } from '../domain/inbox/thread.ts'
export type { ThreadAssignment } from '../domain/inbox/thread.ts'
export type { IssueAssignmentDependencies } from '../application/ports/out/inbox/issue-assignment.ts'

export type {
  IssueMentionDependencies,
  IssueMentionFact,
} from '../application/ports/out/inbox/issue-mention.ts'

export type { ActiveWatch, WatchChange } from '../domain/subscription/repository-watch.ts'

export { inboxCursorScope, isInboxCursor } from './inbox-cursor.ts'

export type InboxGroup = 'date' | 'repository'

export type NotificationPanel = 'settings' | 'watching' | 'subscriptions' | 'invitations'

export type NotificationFilters = CursorInput<InboxCursor> & {
  view?: 'saved' | 'done'
  unread?: true
  repository?: string
  term?: string
  sort?: InboxSort
  group?: InboxGroup
  panel?: NotificationPanel
}

export type NotificationRepository = {
  repositoryId: string
  ownerId: string
  repositoryName: string
}

export type { InboxCursor, InboxFilter, InboxView, InboxSort } from './inbox-cursor.ts'

export type InboxPage = CursorContinuation<InboxCursor> & {
  notices: Array<AssignmentNotice>
  repositories?: Array<NotificationRepository & { count: number }>
  watching?: Array<NotificationRepository & { since: number }>
}

export type AssignmentNotice = RepositoryItemLocation & {
  threadId: string
  issueId?: string
  resourceKind?: 'pull' | 'discussion'
  resourceId?: string
  version: number
  occurredAt: number
  repositoryName: string
  title: string
  reason?: 'assignment' | CollaborationReason
  subscribed?: boolean
  resourceSubscribed?: boolean
  read: boolean
  saved: boolean
  done: boolean
}
