import type { CursorContinuation, CursorInput } from '../../../core/query/cursor.ts'
export type InboxView = 'inbox' | 'saved' | 'done' | 'subscriptions'
export type InboxSort = 'newest' | 'oldest'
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

export type InboxCursor = { seconds: number; nanos: number; occurredAt: number; id: string }
export type InboxFilter = CursorInput<InboxCursor> & {
  view?: InboxView
  unread?: boolean
  repositoryId?: string
  term?: string
  sort?: InboxSort
  overview?: 'repositories' | 'watching' | 'subscriptions'
}
export type InboxPage = CursorContinuation<InboxCursor> & {
  notices: AssignmentNotice[]
  repositories?: (NotificationRepository & { count: number })[]
  watching?: (NotificationRepository & { since: number })[]
}

export type AssignmentNotice = {
  threadId: string
  issueId?: string
  resourceKind?: 'pull' | 'discussion'
  resourceId?: string
  version: number
  occurredAt: number
  repositoryName: string
  ownerId: string
  repositoryId: string
  number: number
  title: string
  reason?: 'assignment' | import('../domain/inbox/thread.ts').CollaborationReason
  subscribed?: boolean
  resourceSubscribed?: boolean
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

export function isInboxCursor(input: unknown): input is InboxCursor {
  if (!input || typeof input !== 'object') return false
  const c = input as Partial<InboxCursor>
  return (
    [c.seconds, c.nanos, c.occurredAt].every(
      (v) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0,
    ) &&
    c.nanos! < 1e9 &&
    typeof c.id === 'string' &&
    /^[0-9a-f]{64}$/.test(c.id)
  )
}
