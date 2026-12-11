import { subscriptionScope, subscriptionResult } from './repository-subscription.schema.ts'
import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'

export const contract = {
  operationId: 'notification.subscription.read',
  authentication: 'required',
  input: v.object(subscriptionScope),
  output: subscriptionResult,
} as const satisfies OperationContract
