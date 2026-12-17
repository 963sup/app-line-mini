import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFieldSchema as field } from '../../../../../core/resource/input.ts'
/** Preserves the Item ID and creates its source Issue under the destination's creation policy. */
export const contract = {
  operationId: 'project.projectItem.convertDraftIssue',
  authentication: 'required',
  input: v.object({ subject: field, itemId: field, projectId: field, repositoryId: field }),
  output: v.object({
    status: v.picklist(['ok', 'conflict', 'not-found', 'forbidden', 'unauthenticated']),
  }),
} as const satisfies OperationContract
