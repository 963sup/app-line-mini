import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFieldSchema as field } from '../../../../../core/resource/input.ts'

export const contract = {
  operationId: 'project.projectItem.createDraftIssue',
  authentication: 'required',
  input: v.object({ subject: field, projectId: field, requestId: field, title: field }),
  output: v.union([
    v.object({ status: v.literal('ok'), itemId: v.string() }),
    v.object({
      status: v.picklist(['invalid', 'conflict', 'not-found', 'forbidden', 'unauthenticated']),
    }),
  ]),
} as const satisfies OperationContract
