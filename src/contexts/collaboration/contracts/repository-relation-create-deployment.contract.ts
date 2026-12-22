import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'
import { deployment, description, requestId, text } from './repository-relation.schema.ts'

export const createDeploymentContract = {
  operationId: 'repository.relation.createDeployment',
  authentication: 'required',
  http: { method: 'POST', path: '/api/repos/$owner/$repo/deployments', status: 201 },
  input: v.strictObject({
    requestId,
    ref: text,
    auto_merge: v.literal(false),
    environment: v.optional(text, 'production'),
    task: v.optional(text, 'deploy'),
    description: description,
  }),
  output: v.union([v.object({ status: v.literal('ok'), ...deployment.entries }), failure]),
} as const
