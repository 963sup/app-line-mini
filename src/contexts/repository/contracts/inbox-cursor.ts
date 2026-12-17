import type { CursorInput } from '../../../core/query/cursor.ts'

export type InboxCursor = {
  seconds: number
  nanos: number
  occurredAt: number
  id: string
  scope: string
}

export type InboxView = 'inbox' | 'saved' | 'done' | 'subscriptions'
export type InboxSort = 'newest' | 'oldest'

export type InboxFilter = CursorInput<InboxCursor> & {
  view?: InboxView
  unread?: boolean
  repositoryId?: string
  term?: string
  sort?: InboxSort
  overview?: 'repositories' | 'watching' | 'subscriptions'
}

/** Canonical query semantics, independent of the page position. Overviews do not paginate. */
export function inboxCursorScope(subject: string, filter: InboxFilter) {
  const view = filter.view ?? 'inbox'
  return [
    subject,
    filter.repositoryId || null,
    view,
    view !== 'subscriptions' && filter.unread ? 1 : 0,
    filter.term?.toLowerCase() || null,
    filter.sort ?? 'newest',
  ] as const
}

/** Validate the wire cursor, including the representable Firestore read-time range. */
export function isInboxCursor(input: unknown): input is InboxCursor {
  if (!input || typeof input !== 'object') return false
  const c = input as Partial<InboxCursor>
  return (
    [c.seconds, c.nanos, c.occurredAt].every(
      (v) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0,
    ) &&
    c.seconds! <= 253402300799 &&
    c.nanos! < 1e9 &&
    [c.id, c.scope].every((v) => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v))
  )
}
