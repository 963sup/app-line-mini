import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { organizationScope } from '../../../../account/contracts/index.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'

function parseCreateProject(value: unknown) {
  return { ...resourceFields(value, ['title', 'requestId']), ...organizationScope(value) }
}

export const contract = {
  operationId: 'project.project.create',
  authentication: 'required',
  input: v.pipe(v.unknown(), v.transform(parseCreateProject)),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      project: v.object({ id: v.string(), number: v.number(), title: v.string() }),
    }),
    v.object({ status: v.picklist(['invalid', 'conflict', 'unauthenticated', 'forbidden']) }),
  ]),
  http: { method: 'POST', path: '/api/project/create-project', status: 200 },
} as const satisfies OperationContract
