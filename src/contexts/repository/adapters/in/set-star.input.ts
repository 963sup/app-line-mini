import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
  const fields = resourceFields(input, ['subject', 'repositoryId'])
  if (
    !input ||
    typeof input !== 'object' ||
    !('starred' in input) ||
    typeof input.starred !== 'boolean'
  )
    throw new Error('無效的星標狀態')
  return { ...fields, starred: input.starred }
}
