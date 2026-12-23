import type { CollaborationReason } from '../domain/notification-inbox-thread.aggregate.ts'
import type { RepositoryItemLocation } from '../../collaboration/contracts/repository-public.api.ts'
import type { CursorContinuation } from '../../../core/query/query-cursor.core.ts'
import type { InboxCursor, InboxFilter } from './notification-inbox-cursor.schema.ts'

export { decideDigestSubscription } from '../domain/notification-daily-digest-digest-subscription.entity.ts'
export { dueDigestItems } from '../domain/notification-daily-digest-digest-items.service.ts'
export { digestDay } from '../domain/notification-daily-digest-digest-window.vo.ts'
export {
  watchKinds,
  changeWatch,
} from '../domain/notification-subscription-repository-watch.aggregate.ts'

export type ReadInbox = (filter?: InboxFilter) => Promise<InboxPage>

export type {
  ActiveWatch,
  WatchChange,
} from '../domain/notification-subscription-repository-watch.aggregate.ts'

export { inboxCursorScope, isInboxCursor } from './notification-inbox-cursor.schema.ts'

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

type InboxPage = CursorContinuation<InboxCursor> & {
  notices: Array<AssignmentNotice>
  repositories?: Array<NotificationRepository & { count: number }>
  watching?: Array<NotificationRepository & { since: number }>
}

export type AssignmentNotice = RepositoryItemLocation & {
  threadId: string
  lastReadAt?: number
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

export type LineGroupDelivery = {
  repositoryId: string
  revision: string
  groupId: string
}

export type LineGroupClosure = LineGroupDelivery & {
  eventId: string
  ownerId: string
  number: number
}
