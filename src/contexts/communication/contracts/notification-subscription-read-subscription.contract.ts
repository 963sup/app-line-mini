import {
  subscriptionResult,
  subscriptionScope,
} from './notification-repository-subscription.schema.ts'
import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'

export const readSubscriptionContract = {
  operationId: 'notification.subscription.read',
  authentication: 'required',
  input: v.object(subscriptionScope),
  output: subscriptionResult,
} as const satisfies OperationContract
