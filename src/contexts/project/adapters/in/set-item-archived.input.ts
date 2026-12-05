import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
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
