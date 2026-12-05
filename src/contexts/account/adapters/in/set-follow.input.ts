import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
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
