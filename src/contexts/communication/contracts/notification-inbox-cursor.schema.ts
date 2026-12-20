import type { CursorInput } from '../../../core/query/query-cursor.core.ts'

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

function isCursorInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function isCursorDigest(value: unknown) {
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value)
}

/** Validate the wire cursor, including the representable Firestore read-time range. */
export function isInboxCursor(input: unknown): input is InboxCursor {
  if (!input || typeof input !== 'object') return false
  return (
    'seconds' in input &&
    isCursorInteger(input.seconds) &&
    input.seconds <= 253402300799 &&
    'nanos' in input &&
    isCursorInteger(input.nanos) &&
    input.nanos < 1e9 &&
    'occurredAt' in input &&
    isCursorInteger(input.occurredAt) &&
    'id' in input &&
    isCursorDigest(input.id) &&
    'scope' in input &&
    isCursorDigest(input.scope)
  )
}
