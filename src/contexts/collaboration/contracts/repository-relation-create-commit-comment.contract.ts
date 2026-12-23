import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'
import { comment, lineNumber, requestId, text } from './repository-relation.schema.ts'

export const createCommitCommentContract = {
  operationId: 'repository.relation.createCommitComment',
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/repos/$owner/$repo/commits/$commit_sha/comments',
    status: 201,
  },
  input: v.pipe(
    v.strictObject({
      requestId,
      body: text,
      commit_sha: text,
      path: v.optional(text),
      position: v.optional(lineNumber),
      line: v.optional(lineNumber),
    }),
    v.check(
      ({ path, position, line }) =>
        (!position && !line) || (!!path && (!position || !line || position === line)),
    ),
  ),
  output: v.union([v.object({ status: v.literal('ok'), ...comment.entries }), failure]),
} as const
