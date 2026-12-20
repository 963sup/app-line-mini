import { parseResourceNumber } from '../../../core/resource/resource-location.core.ts'
import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

export const readPublicContainerContract = {
  operationId: 'project.project.readPublicSummary',
  authentication: 'anonymous-allowed',
  input: v.object({
    ownerId: resourceFieldSchema,
    number: v.pipe(
      resourceFieldSchema,
      v.check((value) => {
        const parsed = parseResourceNumber(value)
        return parsed !== undefined && parsed <= 2147483647
      }),
    ),
  }),
  output: v.variant('status', [
    v.object({ status: v.literal('not-found') }),
    v.object({ status: v.literal('ok'), container: v.object({ title: v.string() }) }),
  ]),
  http: { method: 'GET', path: '/api/project/read-public-container', status: 200 },
} as const satisfies OperationContract
