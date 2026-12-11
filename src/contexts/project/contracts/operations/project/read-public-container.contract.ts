import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'

function parseReadPublicProjectSummaryInput(input: unknown) {
  const { ownerId, number } = resourceFields(input, ['ownerId', 'number'])
  if (
    !/^[1-9]\d*$/.test(number) ||
    !Number.isSafeInteger(Number(number)) ||
    Number(number) > 2147483647
  )
    throw Error('無效專案編號')
  return { ownerId, number }
}

export const readPublicProjectSummaryContract = {
  operationId: 'project.project.readPublicSummary',
  authentication: 'anonymous-allowed',
  input: v.pipe(v.unknown(), v.transform(parseReadPublicProjectSummaryInput)),
  output: v.variant('status', [
    v.object({ status: v.literal('not-found') }),
    v.object({ status: v.literal('ok'), container: v.object({ title: v.string() }) }),
  ]),
  http: { method: 'GET', path: '/api/project/read-public-container', status: 200 },
} as const satisfies OperationContract
