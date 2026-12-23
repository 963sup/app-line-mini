import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'
import {
  deployment,
  deploymentPayload,
  description,
  requestId,
  text,
} from './repository-relation.schema.ts'

export const createDeploymentContract = {
  operationId: 'repository.relation.createDeployment',
  authentication: 'required',
  http: { method: 'POST', path: '/api/repos/$owner/$repo/deployments', status: 201 },
  input: v.strictObject({
    requestId,
    ref: text,
    required_contexts: v.optional(
      v.pipe(
        v.array(text),
        v.maxLength(32),
        v.check((values) => new Set(values).size === values.length),
      ),
    ),
    payload: v.optional(deploymentPayload),
    production_environment: v.optional(v.boolean()),
    transient_environment: v.optional(v.boolean()),
    auto_merge: v.literal(false),
    environment: v.optional(text, 'production'),
    task: v.optional(text, 'deploy'),
    description: description,
  }),
  output: v.union([v.object({ status: v.literal('ok'), ...deployment.entries }), failure]),
} as const
