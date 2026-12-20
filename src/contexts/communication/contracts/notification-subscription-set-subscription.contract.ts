import {
  subscriptionResult,
  subscriptionScope,
  watchPolicy,
} from './notification-repository-subscription.schema.ts'
import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'

export const setSubscriptionContract = {
  operationId: 'notification.subscription.set',
  authentication: 'required',
  input: v.strictObject({ ...subscriptionScope, policy: watchPolicy }),
  output: subscriptionResult,
} as const satisfies OperationContract
