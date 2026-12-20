import type { CollaborationReason } from '../domain/notification-inbox-thread.aggregate.ts'
import type { RepositoryItemLocation } from '../../../core/resource/resource-location.core.ts'
import type { CursorContinuation, CursorInput } from '../../../core/query/query-cursor.core.ts'
import type { InboxCursor, InboxFilter, InboxSort } from './notification-inbox-cursor.schema.ts'

export { decideDigestSubscription } from '../domain/notification-daily-digest-digest-subscription.entity.ts'
export { dueDigestItems } from '../domain/notification-daily-digest-digest-items.service.ts'
export { digestDay } from '../domain/notification-daily-digest-digest-window.vo.ts'
export {
  watchKinds,
  changeWatch,
} from '../domain/notification-subscription-repository-watch.aggregate.ts'

export type ReadInbox = (filter?: InboxFilter) => Promise<InboxPage>

export { applyCollaboration } from '../domain/notification-inbox-collaboration.service.ts'
export type {
  CollaborationCandidate,
  CollaborationFact,
} from '../domain/notification-inbox-collaboration.service.ts'

export type { CollaborationDependencies } from '../ports/outbound/notification-collaboration.out-port.ts'
export { applyAssignment, applyMention } from '../domain/notification-inbox-thread.aggregate.ts'
export type { ThreadAssignment } from '../domain/notification-inbox-thread.aggregate.ts'
export type { IssueAssignmentDependencies } from '../ports/outbound/notification-issue-assignment.out-port.ts'

export type {
  IssueMentionDependencies,
  IssueMentionFact,
} from '../ports/outbound/notification-issue-mention.out-port.ts'

export type {
  ActiveWatch,
  WatchChange,
} from '../domain/notification-subscription-repository-watch.aggregate.ts'

export { inboxCursorScope, isInboxCursor } from './notification-inbox-cursor.schema.ts'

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

export type {
  InboxCursor,
  InboxFilter,
  InboxView,
  InboxSort,
} from './notification-inbox-cursor.schema.ts'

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
  resourceSubscribed: boolean
  read: boolean
  saved: boolean
  done: boolean
}
