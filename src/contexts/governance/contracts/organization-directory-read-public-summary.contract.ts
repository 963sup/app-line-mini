import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import { isOwnerAccountId } from './organization-account-selection.schema.ts'

export const readPublicSummaryContract = {
  operationId: 'account.directory.readPublicSummary',
  authentication: 'anonymous-allowed',
  input: v.union([
    v.object({ accountId: v.custom<string>(isOwnerAccountId) }),
    v.object({ enterprise: v.pipe(v.string(), v.maxLength(100)) }),
    v.object({
      username: v.pipe(v.string(), v.maxLength(39)),
      slug: v.optional(v.pipe(v.string(), v.maxLength(100))),
    }),
  ]),
  output: v.variant('status', [
    v.object({ status: v.literal('not-found') }),
    v.object({ status: v.literal('ok'), title: v.string() }),
  ]),
} as const satisfies OperationContract
