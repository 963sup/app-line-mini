import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'
import { subscription } from './repository-relation.schema.ts'

export const deleteSubscriptionContract = {
  operationId: 'repository.relation.deleteSubscription',
  authentication: 'required',
  http: { method: 'DELETE', path: '/api/repos/$owner/$repo/subscription', status: 204 },
  input: v.strictObject({}),
  output: v.union([subscription, failure]),
} as const
