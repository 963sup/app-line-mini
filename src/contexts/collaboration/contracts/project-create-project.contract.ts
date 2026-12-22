import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import { isOrganizationId } from '../../governance/contracts/organization-public.api.ts'
import { resourceFieldSchema } from './project-resource-fields.schema.ts'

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
} as const satisfies OperationContract
