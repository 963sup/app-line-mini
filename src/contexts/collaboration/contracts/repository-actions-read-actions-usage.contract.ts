import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'

export const readActionsUsageContract = {
  operationId: 'repository.read-actions-usage',
  authentication: 'required',
  input: v.object({
    subject: v.pipe(v.string(), v.nonEmpty()),
    repositoryId: v.pipe(v.string(), v.nonEmpty(), v.regex(/^[^/]+$/)),
  }),
  output: v.union([
    v.object({ status: v.literal('ok'), count: v.pipe(v.number(), v.integer(), v.minValue(0)) }),
    v.object({ status: v.literal('no-workflows') }),
    v.object({ status: v.picklist(['unauthenticated', 'forbidden', 'not-found']) }),
  ]),
} as const satisfies OperationContract
