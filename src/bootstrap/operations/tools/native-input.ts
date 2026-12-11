import * as v from 'valibot'

const id = v.pipe(
  v.string(),
  v.regex(/^[A-Za-z0-9_:.-]{1,128}$/),
  v.check((x) => x !== '.' && x !== '..'),
)
const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const date = v.nullable(v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/u)))
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const scope = {
  subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
  ownerId: id,
  repositoryId: id,
  kind: v.picklist(['task', 'event', 'reminder', 'announcement', 'expense']),
}
const target = { ...scope, id }

export const nativeToolsInput = v.variant('action', [
  v.object({ ...scope, action: v.literal('list'), cursor: v.optional(id) }),
  v.object({ ...target, action: v.literal('create'), title, date }),
  v.object({
    ...target,
    action: v.literal('edit'),
    title,
    date,
    expectedTitle: title,
    expectedDate: date,
  }),
  v.object({ ...target, action: v.literal('complete') }),
  v.object({ ...target, action: v.literal('cancel') }),
  v.object({
    ...target,
    action: v.literal('publish'),
    title,
    body: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(8192)),
  }),
  v.object({
    ...target,
    action: v.literal('revise'),
    title,
    body: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(8192)),
    version,
  }),
  v.object({ ...target, action: v.literal('withdraw'), version }),
  v.object({
    ...target,
    action: v.literal('submit'),
    title,
    amount: v.pipe(v.string(), v.maxLength(12)),
    currency: v.picklist(['TWD', 'JPY', 'USD']),
    evidence: v.object({ fileId: id, revisionId: id }),
  }),
  v.object({ ...target, action: v.literal('approve'), version }),
  v.object({ ...target, action: v.literal('reject'), version }),
])

export type NativeToolsInput = v.InferOutput<typeof nativeToolsInput>
