import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

export const createDraftIssueContract = {
  operationId: 'project.projectItem.createDraftIssue',
  authentication: 'required',
  input: v.object({
    subject: resourceFieldSchema,
    projectId: resourceFieldSchema,
    requestId: resourceFieldSchema,
    title: resourceFieldSchema,
  }),
  output: v.union([
    v.object({ status: v.literal('ok'), itemId: v.string() }),
    v.object({
      status: v.picklist(['invalid', 'conflict', 'not-found', 'forbidden', 'unauthenticated']),
    }),
  ]),
} as const satisfies OperationContract
