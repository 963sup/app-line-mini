import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'
import { issueMutationOutput } from './issue-schema.ts'

/** Source-scoped comment commands; actor and Issue number are resolved by the existing composition. */
const scope = {
  expectedSubject: id,
  ownerId: id,
  repositoryId: id,
  issueNumber: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  commentId: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)),
  expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
}
const actions = {
  'edit-comment': {
    operationId: 'repository.issueComment.update',
    input: v.object({
      ...scope,
      action: v.literal('edit-comment'),
      body: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(8192)),
    }),
  },
  'delete-comment': {
    operationId: 'repository.issueComment.delete',
    input: v.object({ ...scope, action: v.literal('delete-comment') }),
  },
}
export const contract = {
  authentication: 'required',
  actions,
  input: v.union([actions['edit-comment'].input, actions['delete-comment'].input]),
  output: issueMutationOutput,
} as const
