import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'
import { check, description, requestId, text, web } from './repository-relation.schema.ts'

export const createStatusContract = {
  operationId: 'repository.relation.createStatus',
  authentication: 'required',
  http: { method: 'POST', path: '/api/repos/$owner/$repo/statuses/$sha', status: 201 },
  input: v.strictObject({
    requestId,
    state: check.entries.state,
    context: v.optional(text, 'default'),
    description: description,
    target_url: v.optional(v.nullable(web), null),
    sha: text,
  }),
  output: v.union([v.object({ status: v.literal('ok'), ...check.entries }), failure]),
} as const
