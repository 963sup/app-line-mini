import { asciiResourceIdSchema } from '../../../core/resource/resource-input.core.ts'
import * as v from 'valibot'

const version = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const scope = {
  ownerId: asciiResourceIdSchema,
  repositoryId: asciiResourceIdSchema,
  id: asciiResourceIdSchema,
}
const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(512))
const body = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(8_192))
const expectedSubject = v.pipe(v.string(), v.nonEmpty(), v.maxLength(128))
const commandScope = { ...scope, subject: v.optional(expectedSubject) }

const actions = {
  inbox: {
    operationId: 'content.announcement.inbox',
    input: v.object({ action: v.literal('inbox'), expectedSubject }),
  },
  markRead: {
    operationId: 'content.announcement.markRead',
    input: v.object({ ...scope, action: v.literal('markRead'), version, expectedSubject }),
  },
  feed: {
    operationId: 'content.announcement.feed',
    input: v.object({
      action: v.literal('feed'),
      references: v.pipe(v.array(v.object(scope)), v.maxLength(30)),
    }),
  },
  read: {
    operationId: 'content.announcement.read',
    input: v.object({ ...commandScope, action: v.literal('read') }),
  },
  publish: {
    operationId: 'content.announcement.publish',
    input: v.object({ ...commandScope, action: v.literal('publish'), title, body }),
  },
  revise: {
    operationId: 'content.announcement.revise',
    input: v.object({ ...commandScope, action: v.literal('revise'), version, title, body }),
  },
  list: {
    operationId: 'content.announcement.list',
    input: v.object({
      ownerId: asciiResourceIdSchema,
      repositoryId: asciiResourceIdSchema,
      subject: expectedSubject,
      action: v.literal('list'),
      cursor: v.optional(asciiResourceIdSchema),
    }),
  },
  withdraw: {
    operationId: 'content.announcement.withdraw',
    input: v.object({ ...commandScope, action: v.literal('withdraw'), version }),
  },
} as const

const input = v.variant('action', [
  actions.read.input,
  actions.inbox.input,
  actions.markRead.input,
  actions.feed.input,
  actions.publish.input,
  actions.withdraw.input,
  actions.revise.input,
  actions.list.input,
])
const record = v.object({
  id: asciiResourceIdSchema,
  version,
  title,
  body,
  state: v.picklist(['published', 'withdrawn']),
})

export const announcementContract = {
  authentication: 'required',
  actions,
  input,
  output: v.union([
    v.object({
      status: v.literal('ok'),
      rows: v.array(
        v.object({ id: asciiResourceIdSchema, title, body, version, publishedAt: v.number() }),
      ),
      nextCursor: v.nullable(asciiResourceIdSchema),
      canWrite: v.boolean(),
    }),
    v.object({
      status: v.literal('ok'),
      announcements: v.array(
        v.object({ ...scope, record, read: v.boolean(), repositoryName: v.string() }),
      ),
    }),
    v.object({ status: v.literal('ok'), entries: v.array(v.object({ ...scope, record })) }),
    v.object({ status: v.literal('ok'), record: v.optional(record) }),
    v.object({
      status: v.picklist([
        'forbidden',
        'unauthenticated',
        'invalid',
        'conflict',
        'not-found',
        'limit',
      ]),
    }),
  ]),
  http: { method: 'POST', path: '/api/content/announcements', status: 200 },
} as const
