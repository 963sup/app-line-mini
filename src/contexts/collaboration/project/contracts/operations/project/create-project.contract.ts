import * as v from 'valibot'
import type { OperationContract } from '../../../../../../core/operation/contract.ts'
import { isOrganizationId } from '../../../../../governance/organization/contracts/index.ts'
import { resourceFieldSchema } from '../../../../../../core/resource/input.ts'

export const createProjectContract = {
  operationId: 'project.project.create',
  authentication: 'required',
  input: v.object({
    title: resourceFieldSchema,
    requestId: resourceFieldSchema,
    organizationId: v.exactOptional(v.custom<string>(isOrganizationId)),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      project: v.object({ id: v.string(), number: v.number(), title: v.string() }),
    }),
    v.object({ status: v.picklist(['invalid', 'conflict', 'unauthenticated', 'forbidden']) }),
  ]),
  http: { method: 'POST', path: '/api/project/create-project', status: 200 },
} as const satisfies OperationContract
