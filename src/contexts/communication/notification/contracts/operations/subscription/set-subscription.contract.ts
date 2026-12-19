import {
  subscriptionResult,
  subscriptionScope,
  watchPolicy,
} from './repository-subscription.schema.ts'
import * as v from 'valibot'
import type { OperationContract } from '../../../../../../core/operation/contract.ts'

export const setSubscriptionContract = {
  operationId: 'notification.subscription.set',
  authentication: 'required',
  input: v.union([
    v.object({ ...subscriptionScope, watching: v.boolean(), policy: v.optional(v.never()) }),
    v.object({ ...subscriptionScope, policy: watchPolicy, watching: v.optional(v.never()) }),
  ]),
  output: subscriptionResult,
} as const satisfies OperationContract
