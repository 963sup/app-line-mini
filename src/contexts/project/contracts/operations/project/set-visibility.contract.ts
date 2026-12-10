import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
function parseSetProjectVisibilityInput(input: unknown) {
  const scope = resourceFields(input, ['subject', 'id', 'ownerId'])
  if (
    !input ||
    typeof input !== 'object' ||
    !('version' in input) ||
    typeof input.version !== 'number' ||
    !Number.isSafeInteger(input.version) ||
    input.version < 0 ||
    input.version >= 2147483647 ||
    !('visible' in input) ||
    typeof input.visible !== 'boolean'
  )
    throw Error('需要可見性及當前版本')
  return { ...scope, version: input.version, visible: input.visible }
}

export const contract = {
  operationId: 'project.project.setVisibility',
  authentication: 'required',
  input: v.pipe(v.unknown(), v.transform(parseSetProjectVisibilityInput)),
  output: v.object({ status: v.picklist(['ok', 'conflict', 'forbidden', 'unauthenticated']) }),
} as const satisfies OperationContract
