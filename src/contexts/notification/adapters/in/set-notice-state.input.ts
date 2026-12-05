import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
  const { subject, issueId, field } = resourceFields(input, ['subject', 'issueId', 'field'])
  if (field !== 'read' && field !== 'done' && field !== 'saved') throw new Error('無效通知狀態')
  if (
    !input ||
    typeof input !== 'object' ||
    !('version' in input) ||
    typeof input.version !== 'number' ||
    !Number.isSafeInteger(input.version) ||
    input.version < 1 ||
    !('value' in input) ||
    typeof input.value !== 'boolean'
  )
    throw new Error('無效通知操作')
  return { subject, issueId, field, version: input.version, value: input.value } as const
}
