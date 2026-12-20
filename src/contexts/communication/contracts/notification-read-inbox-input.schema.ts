import type { InboxCursor, InboxFilter } from './notification-public.api.ts'

import * as v from 'valibot'
import { inboxCursorScope, isInboxCursor } from './notification-public.api.ts'

export const cursorSchema = v.custom<InboxCursor>(isInboxCursor)
export const readInboxInput = v.object({
  subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(512)),
  view: v.optional(v.picklist(['inbox', 'saved', 'done', 'subscriptions'])),
  unread: v.optional(v.boolean()),
  repositoryId: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(512))),
  cursor: v.optional(cursorSchema),
  term: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(128))),
  sort: v.optional(v.picklist(['newest', 'oldest'])),
  overview: v.optional(v.picklist(['repositories', 'watching', 'subscriptions'])),
})

/** Identity for a validated query, not a replacement for its wire input.
 * Keep invalid input separate so a cache hit cannot turn rejection into success. */
export function inboxQueryIdentity(subject: string, filter: InboxFilter) {
  const parsed = v.safeParse(readInboxInput, { ...filter, subject })
  if (!parsed.success) return { ...filter, invalid: true } as const
  const { cursor, overview } = parsed.output
  const position = cursor && {
    id: cursor.id,
    scope: cursor.scope,
    occurredAt: cursor.occurredAt,
    seconds: cursor.seconds,
    nanos: cursor.nanos,
  }
  // Overviews ignore detail filters, but a supplied cursor still causes rejection.
  if (overview) return { overview, cursor: position }
  const [, repositoryId, view, unread, term, sort] = inboxCursorScope(subject, parsed.output)
  return {
    repositoryId: repositoryId ?? undefined,
    view,
    unread: unread ? true : undefined,
    term: term ?? undefined,
    sort,
    cursor: position,
  }
}
