import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFieldSchema as field } from '../../../../../core/resource/input.ts'

export const contract = {
  operationId: 'project.projectItem.setArchived',
  authentication: 'required',
  input: v.object({ projectId: field, subject: field, itemId: field, archived: v.boolean() }),
  output: v.object({
    status: v.picklist(['ok', 'conflict', 'not-found', 'forbidden', 'unauthenticated']),
  }),
} as const satisfies OperationContract
