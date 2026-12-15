import * as v from 'valibot'
import { commentReactionKind } from '../comment-reaction-schema.ts'
import { parseManageDiscussionsInput } from './manage-discussions.input.ts'
import {
  resourceFieldSchema as id,
  parsedResourceInput,
} from '../../../../../core/resource/input.ts'

const scope = { subject: id, repositoryId: id }
const version = v.number()
const discussion = { ...scope, discussionId: id }
const versionedDiscussion = { ...discussion, version }

const output = v.object({
  status: v.picklist(['ok', 'forbidden', 'not-found', 'conflict', 'unauthenticated']),
})

const actions = {
  'add-reaction': {
    operationId: 'repository.discussionCommentReaction.add',
    input: parsedResourceInput(
      {
        ...discussion,
        action: v.literal('add-reaction'),
        commentId: id,
        reaction: commentReactionKind,
      },
      parseManageDiscussionsInput,
    ),
  },
  'remove-reaction': {
    operationId: 'repository.discussionCommentReaction.remove',
    input: parsedResourceInput(
      {
        ...discussion,
        action: v.literal('remove-reaction'),
        commentId: id,
        reaction: commentReactionKind,
      },
      parseManageDiscussionsInput,
    ),
  },
  'create-category': {
    operationId: 'repository.discussionCategory.create',
    input: parsedResourceInput(
      {
        ...scope,
        id,
        name: v.string(),
        format: v.picklist(['question', 'open', 'announcement']),
        action: v.literal('create-category'),
      },
      parseManageDiscussionsInput,
    ),
  },
  start: {
    operationId: 'repository.discussion.create',
    input: parsedResourceInput(
      {
        ...scope,
        id,
        categoryId: id,
        title: v.string(),
        body: v.string(),
        action: v.literal('start'),
      },
      parseManageDiscussionsInput,
    ),
  },
  'create-issue': {
    operationId: 'repository.discussion.createIssue',
    input: parsedResourceInput(
      {
        ...discussion,
        id,
        action: v.literal('create-issue'),
      },
      parseManageDiscussionsInput,
    ),
  },
  comment: {
    operationId: 'repository.discussionComment.create',
    input: parsedResourceInput(
      {
        ...discussion,
        id,
        body: v.string(),
        parentId: v.optional(id),
        action: v.literal('comment'),
      },
      parseManageDiscussionsInput,
    ),
  },
  'edit-comment': {
    operationId: 'repository.discussionComment.update',
    input: parsedResourceInput(
      {
        ...discussion,
        action: v.literal('edit-comment'),
        commentId: id,
        expectedVersion: v.number(),
        body: v.string(),
      },
      parseManageDiscussionsInput,
    ),
  },
  'moderate-comment': {
    operationId: 'repository.discussionComment.moderate',
    input: parsedResourceInput(
      {
        ...discussion,
        action: v.literal('moderate-comment'),
        commentId: id,
        expectedVersion: v.number(),
      },
      parseManageDiscussionsInput,
    ),
  },
  'delete-comment': {
    operationId: 'repository.discussionComment.delete',
    input: parsedResourceInput(
      {
        ...discussion,
        action: v.literal('delete-comment'),
        commentId: id,
        expectedVersion: v.number(),
      },
      parseManageDiscussionsInput,
    ),
  },
  'revise-announcement': {
    operationId: 'repository.discussionAnnouncement.revise',
    input: parsedResourceInput(
      {
        ...versionedDiscussion,
        action: v.literal('revise-announcement'),
        title: v.string(),
        body: v.string(),
      },
      parseManageDiscussionsInput,
    ),
  },
  'withdraw-announcement': {
    operationId: 'repository.discussionAnnouncement.withdraw',
    input: parsedResourceInput(
      { ...versionedDiscussion, action: v.literal('withdraw-announcement') },
      parseManageDiscussionsInput,
    ),
  },
  answer: {
    operationId: 'repository.discussionAnswer.set',
    input: parsedResourceInput(
      {
        ...versionedDiscussion,
        commentId: id,
        action: v.literal('answer'),
      },
      parseManageDiscussionsInput,
    ),
  },
  'clear-answer': {
    operationId: 'repository.discussionAnswer.clear',
    input: parsedResourceInput(
      {
        ...versionedDiscussion,
        action: v.literal('clear-answer'),
      },
      parseManageDiscussionsInput,
    ),
  },
  close: {
    operationId: 'repository.discussion.close',
    input: parsedResourceInput(
      {
        ...versionedDiscussion,
        action: v.literal('close'),
      },
      parseManageDiscussionsInput,
    ),
  },
  reopen: {
    operationId: 'repository.discussion.reopen',
    input: parsedResourceInput(
      {
        ...versionedDiscussion,
        action: v.literal('reopen'),
      },
      parseManageDiscussionsInput,
    ),
  },
}

export const contract = {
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
