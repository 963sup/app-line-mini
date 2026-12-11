import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
function parseSetItemArchivedInput(input: unknown) {
  const fields = resourceFields(input, ['projectId', 'subject', 'itemId'])
  if (
    !input ||
    typeof input !== 'object' ||
    !('archived' in input) ||
    typeof input.archived !== 'boolean'
  )
    throw new Error('需要指定封存狀態')
  return { ...fields, archived: input.archived }
}

export const contract = {
  operationId: 'project.projectItem.setArchived',
  authentication: 'required',
  input: v.pipe(v.unknown(), v.transform(parseSetItemArchivedInput)),
  output: v.object({
    status: v.picklist(['ok', 'conflict', 'not-found', 'forbidden', 'unauthenticated']),
  }),
} as const satisfies OperationContract
