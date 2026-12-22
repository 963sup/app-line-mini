import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'
import { comment, requestId, text } from './repository-relation.schema.ts'

export const createCommitCommentContract = {
  operationId: 'repository.relation.createCommitComment',
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/repos/$owner/$repo/commits/$commit_sha/comments',
    status: 201,
  },
  input: v.strictObject({ requestId, body: text, commit_sha: text }),
  output: v.union([v.object({ status: v.literal('ok'), ...comment.entries }), failure]),
} as const
