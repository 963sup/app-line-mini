import * as v from 'valibot'
import type { OperationContract } from '../../../../../../core/operation/contract.ts'
import { resourceFieldSchema } from '../../../../../../core/resource/input.ts'

export const setItemArchivedContract = {
  operationId: 'project.projectItem.setArchived',
  authentication: 'required',
  input: v.object({
    projectId: resourceFieldSchema,
    subject: resourceFieldSchema,
    itemId: resourceFieldSchema,
    archived: v.boolean(),
  }),
  output: v.object({
    status: v.picklist(['ok', 'conflict', 'not-found', 'forbidden', 'unauthenticated']),
  }),
} as const satisfies OperationContract
