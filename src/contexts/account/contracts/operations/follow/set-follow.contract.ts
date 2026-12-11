import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
function parseSetFollowInput(input: unknown) {
  const { subject, profileId } = resourceFields(input, ['subject', 'profileId'])
  if (
    !input ||
    typeof input !== 'object' ||
    !('following' in input) ||
    typeof input.following !== 'boolean'
  )
    throw new Error('需要指定追蹤狀態')
  return { subject, profileId, following: input.following }
}

export const contract = {
  operationId: 'account.profile.setFollow',
  authentication: 'required',
  input: v.pipe(v.unknown(), v.transform(parseSetFollowInput)),
  output: v.object({
    status: v.picklist(['ok', 'invalid', 'not-found', 'forbidden', 'unauthenticated']),
  }),
} as const satisfies OperationContract
