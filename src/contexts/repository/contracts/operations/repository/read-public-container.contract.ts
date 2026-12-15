import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFieldSchema as field } from '../../../../../core/resource/input.ts'

export const readPublicRepositorySummaryContract = {
  operationId: 'repository.readPublicRepositorySummary',
  authentication: 'anonymous-allowed',
  input: v.object({ ownerId: field, id: field }),
  output: v.variant('status', [
    v.object({ status: v.literal('not-found') }),
    v.object({ status: v.literal('ok'), container: v.object({ title: v.string() }) }),
  ]),
  http: { method: 'GET', path: '/api/repository/read-public-container', status: 200 },
} as const satisfies OperationContract
