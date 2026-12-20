import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
/** Preserves the Item ID and creates its source Issue under the destination's creation policy. */
export const convertDraftIssueContract = {
  operationId: 'project.projectItem.convertDraftIssue',
  authentication: 'required',
  input: v.object({
    subject: resourceFieldSchema,
    itemId: resourceFieldSchema,
    projectId: resourceFieldSchema,
    repositoryId: resourceFieldSchema,
  }),
  output: v.object({
    status: v.picklist(['ok', 'conflict', 'not-found', 'forbidden', 'unauthenticated']),
  }),
} as const satisfies OperationContract
