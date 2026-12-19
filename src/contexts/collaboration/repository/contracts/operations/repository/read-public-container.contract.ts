import * as v from 'valibot'
import type { OperationContract } from '../../../../../../core/operation/contract.ts'
import { resourceFieldSchema } from '../../../../../../core/resource/input.ts'

export const readPublicContainerContract = {
  operationId: 'repository.readPublicRepositorySummary',
  authentication: 'anonymous-allowed',
  input: v.object({ ownerId: resourceFieldSchema, id: resourceFieldSchema }),
  output: v.variant('status', [
    v.object({ status: v.literal('not-found') }),
    v.object({ status: v.literal('ok'), container: v.object({ title: v.string() }) }),
  ]),
  http: { method: 'GET', path: '/api/repository/read-public-container', status: 200 },
} as const satisfies OperationContract
