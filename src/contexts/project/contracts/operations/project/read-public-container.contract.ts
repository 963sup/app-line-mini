import { parseResourceNumber } from '../../../../../core/resource/location.ts'
import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFieldSchema as field } from '../../../../../core/resource/input.ts'

export const readPublicProjectSummaryContract = {
  operationId: 'project.project.readPublicSummary',
  authentication: 'anonymous-allowed',
  input: v.object({
    ownerId: field,
    number: v.pipe(
      field,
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
