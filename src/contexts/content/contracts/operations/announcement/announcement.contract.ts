import * as v from 'valibot'

const id = v.pipe(
  v.string(),
  v.regex(/^[A-Za-z0-9_:.-]{1,128}$/),
  v.check((value) => value !== '.' && value !== '..'),
)
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const scope = { ownerId: id, repositoryId: id, id }
const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const body = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(8_192))

const actions = {
  read: {
    operationId: 'content.announcement.read',
    input: v.object({ ...scope, action: v.literal('read') }),
  },
  publish: {
    operationId: 'content.announcement.publish',
    input: v.object({ ...scope, action: v.literal('publish'), title, body }),
  },
  withdraw: {
    operationId: 'content.announcement.withdraw',
    input: v.object({ ...scope, action: v.literal('withdraw'), version }),
  },
} as const

const input = v.variant('action', [
  actions.read.input,
  actions.publish.input,
  actions.withdraw.input,
])
const record = v.object({
  id,
  version,
  title,
  body,
  state: v.picklist(['published', 'withdrawn']),
})

export const contract = {
  authentication: 'required',
  actions,
  input,
  output: v.union([
    v.object({ status: v.literal('ok'), record: v.optional(record) }),
    v.object({
      status: v.picklist(['forbidden', 'unauthenticated', 'invalid', 'conflict', 'not-found']),
    }),
  ]),
  http: { method: 'POST', path: '/api/content/announcements', status: 200 },
} as const
