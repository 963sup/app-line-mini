import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
function parseConvertDraftIssueInput(input: unknown) {
  return resourceFields(input, ['subject', 'itemId', 'projectId', 'repositoryId'])
}

export const contract = {
  operationId: 'project.projectItem.convertDraftIssue',
  authentication: 'required',
  input: v.pipe(v.unknown(), v.transform(parseConvertDraftIssueInput)),
  output: v.object({
    status: v.picklist(['ok', 'conflict', 'not-found', 'forbidden', 'unauthenticated']),
  }),
} as const satisfies OperationContract
