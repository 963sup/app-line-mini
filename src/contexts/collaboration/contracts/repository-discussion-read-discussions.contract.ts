import * as v from 'valibot'
import { commentHistory } from './repository-comment-history.schema.ts'
import { commentReactions } from './repository-comment-reaction.schema.ts'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

const scope = { subject: resourceFieldSchema, repositoryId: resourceFieldSchema }
const number = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const failure = v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) })
const summary = {
  id: v.string(),
  number: v.number(),
  title: v.string(),
  categoryId: v.string(),
  closed: v.boolean(),
  version: v.number(),
  lastActivityAt: v.optional(v.number()),
}
/** Optional for older clients/records; absence must not grant a privileged UI action. */
const capabilities = v.optional(
  v.object({
    canManage: v.boolean(),
    canPublishAnnouncement: v.boolean(),
    archived: v.boolean(),
  }),
)
const listOutput = v.union([
  v.object({
    status: v.literal('ok'),
    capabilities,
    detail: v.optional(v.undefined()),
    categories: v.array(
      v.object({
        id: v.string(),
        name: v.string(),
        format: v.picklist(['open', 'question', 'announcement']),
      }),
    ),
    discussions: v.array(v.object(summary)),
  }),
  failure,
])
/** 正式詳情保留既有留言欄位，並相容缺少作者或時間的舊資料。 */
const detailOutput = v.union([
  v.object({
    status: v.literal('ok'),
    capabilities,
    categories: v.optional(v.undefined()),
    discussions: v.optional(v.undefined()),
    detail: v.object({
      ...summary,
      authorId: v.optional(v.string()),
      body: v.string(),
      announcement: v.optional(v.object({ version: v.number(), ownerGeneration: v.number() })),
      question: v.boolean(),
      answerId: v.nullable(v.string()),
      mentionedUserIds: v.optional(v.array(v.string())),
      issueNumbers: v.array(v.number()),
      comments: v.array(
        v.object({
          id: v.string(),
          body: v.string(),
          parentId: v.optional(v.string()),
          authorId: v.optional(v.string()),
          createdAt: v.optional(v.number()),
          version: v.optional(v.number()),
          updatedAt: v.optional(v.number()),
          deleted: v.optional(v.boolean()),
          reactions: v.optional(commentReactions),
          history: v.optional(commentHistory),
          moderated: v.optional(v.boolean()),
          deletedBy: v.optional(v.string()),
          mentionedUserIds: v.optional(v.array(v.string())),
        }),
      ),
    }),
  }),
  failure,
])

const actions = {
  list: {
    operationId: 'repository.discussion.list',
    input: v.object({ ...scope, number: v.optional(v.undefined()) }),
    output: listOutput,
  },
  read: {
    operationId: 'repository.discussion.read',
    input: v.object({ ...scope, number }),
    output: detailOutput,
  },
}

export const readDiscussionsContract = {
  authentication: 'required',
  actions,
  input: v.union([actions.list.input, actions.read.input]),
  outputFor(input: { number?: number }) {
    return input.number === undefined ? listOutput : detailOutput
  },
} as const
