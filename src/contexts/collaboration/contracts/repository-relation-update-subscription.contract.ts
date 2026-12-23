import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'
import { inactiveSubscription, subscription } from './repository-relation.schema.ts'

export const updateSubscriptionContract = {
  operationId: 'repository.relation.updateSubscription',
  authentication: 'required',
  http: { method: 'PUT', path: '/api/repos/$owner/$repo/subscription', status: 200 },
  input: v.pipe(
    v.strictObject({ subscribed: v.boolean(), ignored: v.optional(v.boolean()) }),
    v.check((x) => !(x.subscribed && x.ignored)),
  ),
  output: v.union([subscription, inactiveSubscription, failure]),
} as const
