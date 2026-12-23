import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'
import { inactiveSubscription, subscription } from './repository-relation.schema.ts'

export const readSubscriptionContract = {
  operationId: 'repository.relation.readSubscription',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/subscription', status: 200 },
  input: v.strictObject({}),
  output: v.union([subscription, inactiveSubscription, failure]),
} as const
