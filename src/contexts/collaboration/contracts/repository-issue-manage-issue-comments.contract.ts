import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import { commentReactionKind } from './repository-comment-reaction.schema.ts'
import { issueMutationOutput } from './repository-issue.schema.ts'

/** Source-scoped comment commands; actor and Issue number are resolved by the existing composition. */
const scope = {
  expectedSubject: resourceFieldSchema,
  ownerId: resourceFieldSchema,
  repositoryId: resourceFieldSchema,
  issueNumber: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  commentId: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)),
}
const revision = { ...scope, expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(1)) }
const actions = {
  'add-reaction': {
    operationId: 'repository.issueCommentReaction.add',
    input: v.object({ ...scope, action: v.literal('add-reaction'), reaction: commentReactionKind }),
  },
  'remove-reaction': {
    operationId: 'repository.issueCommentReaction.remove',
    input: v.object({
      ...scope,
      action: v.literal('remove-reaction'),
      reaction: commentReactionKind,
    }),
  },
  'edit-comment': {
    operationId: 'repository.issueComment.update',
    input: v.object({
      ...revision,
      action: v.literal('edit-comment'),
      body: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(8192)),
    }),
  },
  'moderate-comment': {
    operationId: 'repository.issueComment.moderate',
    input: v.object({ ...revision, action: v.literal('moderate-comment') }),
  },
  'delete-comment': {
    operationId: 'repository.issueComment.delete',
    input: v.object({ ...revision, action: v.literal('delete-comment') }),
  },
}
export const manageIssueCommentsContract = {
  authentication: 'required',
  actions,
  input: v.union([
    actions['edit-comment'].input,
    actions['delete-comment'].input,
    actions['moderate-comment'].input,
    actions['add-reaction'].input,
    actions['remove-reaction'].input,
  ]),
  output: issueMutationOutput,
} as const
