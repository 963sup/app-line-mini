import type { InboxCursor } from '../../index.ts'
import * as v from 'valibot'
import { isInboxCursor } from '../../index.ts'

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
