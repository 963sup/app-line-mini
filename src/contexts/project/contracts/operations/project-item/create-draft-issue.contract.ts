import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
function parseCreateDraftIssueInput(input: unknown) {
  return resourceFields(input, ['subject', 'projectId', 'requestId', 'title'])
}

export const contract = {
  operationId: 'project.projectItem.createDraftIssue',
  authentication: 'required',
  input: v.pipe(v.unknown(), v.transform(parseCreateDraftIssueInput)),
  output: v.union([
    v.object({ status: v.literal('ok'), itemId: v.string() }),
    v.object({
      status: v.picklist(['invalid', 'conflict', 'not-found', 'forbidden', 'unauthenticated']),
    }),
  ]),
} as const satisfies OperationContract
