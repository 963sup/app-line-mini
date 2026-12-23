import * as v from 'valibot'
import { failure, revisionFields } from './repository-version-resource.schema.ts'
import { requestId, text } from './repository-relation.schema.ts'

export const mergeBranchesContract = {
  operationId: 'repository.relation.mergeBranches',
  authentication: 'required',
  http: { method: 'POST', path: '/api/repos/$owner/$repo/merges', status: 201 },
  input: v.strictObject({ base: text, head: text, requestId, commit_message: v.optional(text) }),
  output: v.union([v.object({ status: v.literal('ok'), ...revisionFields }), failure]),
} as const
