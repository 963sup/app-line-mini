import { resourceFieldSchema, resourceInputSchema } from './repository-resource-fields.schema.ts'
import * as v from 'valibot'
import { commentReactionKind } from './repository-comment-reaction.schema.ts'
import { parseManageDiscussionsInput } from './repository-manage-discussions-input.schema.ts'

const scope = { subject: resourceFieldSchema, repositoryId: resourceFieldSchema }
const version = v.number()
const discussion = { ...scope, discussionId: resourceFieldSchema }
const versionedDiscussion = { ...discussion, version }

const output = v.object({
  status: v.picklist(['ok', 'forbidden', 'not-found', 'conflict', 'unauthenticated']),
})

const inputSchema = resourceInputSchema(parseManageDiscussionsInput)
const actions = {
  'add-reaction': {
    operationId: 'repository.discussionCommentReaction.add',
    input: inputSchema({
      ...discussion,
      action: v.literal('add-reaction'),
      commentId: resourceFieldSchema,
      reaction: commentReactionKind,
    }),
  },
  'remove-reaction': {
    operationId: 'repository.discussionCommentReaction.remove',
    input: inputSchema({
      ...discussion,
      action: v.literal('remove-reaction'),
      commentId: resourceFieldSchema,
      reaction: commentReactionKind,
    }),
  },
  'create-category': {
    operationId: 'repository.discussionCategory.create',
    input: inputSchema({
      ...scope,
      id: resourceFieldSchema,
      name: v.string(),
      format: v.picklist(['question', 'open', 'announcement']),
      action: v.literal('create-category'),
    }),
  },
  start: {
    operationId: 'repository.discussion.create',
    input: inputSchema({
      ...scope,
      id: resourceFieldSchema,
      categoryId: resourceFieldSchema,
      title: v.string(),
      body: v.string(),
      action: v.literal('start'),
    }),
  },
  'create-issue': {
    operationId: 'repository.discussion.createIssue',
    input: inputSchema({
      ...discussion,
      id: resourceFieldSchema,
      action: v.literal('create-issue'),
    }),
  },
  comment: {
    operationId: 'repository.discussionComment.create',
    input: inputSchema({
      ...discussion,
      id: resourceFieldSchema,
      body: v.string(),
      parentId: v.optional(resourceFieldSchema),
      action: v.literal('comment'),
    }),
  },
  'edit-comment': {
    operationId: 'repository.discussionComment.update',
    input: inputSchema({
      ...discussion,
      action: v.literal('edit-comment'),
      commentId: resourceFieldSchema,
      expectedVersion: v.number(),
      body: v.string(),
    }),
  },
  'moderate-comment': {
    operationId: 'repository.discussionComment.moderate',
    input: inputSchema({
      ...discussion,
      action: v.literal('moderate-comment'),
      commentId: resourceFieldSchema,
      expectedVersion: v.number(),
    }),
  },
  'delete-comment': {
    operationId: 'repository.discussionComment.delete',
    input: inputSchema({
      ...discussion,
      action: v.literal('delete-comment'),
      commentId: resourceFieldSchema,
      expectedVersion: v.number(),
    }),
  },
  'revise-announcement': {
    operationId: 'repository.discussionAnnouncement.revise',
    input: inputSchema({
      ...versionedDiscussion,
      action: v.literal('revise-announcement'),
      title: v.string(),
      body: v.string(),
    }),
  },
  'withdraw-announcement': {
    operationId: 'repository.discussionAnnouncement.withdraw',
    input: inputSchema({ ...versionedDiscussion, action: v.literal('withdraw-announcement') }),
  },
  answer: {
    operationId: 'repository.discussionAnswer.set',
    input: inputSchema({
      ...versionedDiscussion,
      commentId: resourceFieldSchema,
      action: v.literal('answer'),
    }),
  },
  'clear-answer': {
    operationId: 'repository.discussionAnswer.clear',
    input: inputSchema({
      ...versionedDiscussion,
      action: v.literal('clear-answer'),
    }),
  },
  close: {
    operationId: 'repository.discussion.close',
    input: inputSchema({
      ...versionedDiscussion,
      action: v.literal('close'),
    }),
  },
  reopen: {
    operationId: 'repository.discussion.reopen',
    input: inputSchema({
      ...versionedDiscussion,
      action: v.literal('reopen'),
    }),
  },
}

export const manageDiscussionsContract = {
  authentication: 'required',
  actions,
  input: v.union([
    actions['create-category'].input,
    actions.start.input,
    actions['create-issue'].input,
    actions.comment.input,
    actions['edit-comment'].input,
    actions['delete-comment'].input,
    actions['moderate-comment'].input,
    actions['add-reaction'].input,
    actions['remove-reaction'].input,
    actions['revise-announcement'].input,
    actions['withdraw-announcement'].input,
    actions.answer.input,
    actions['clear-answer'].input,
    actions.close.input,
    actions.reopen.input,
  ]),
  output,
} as const
