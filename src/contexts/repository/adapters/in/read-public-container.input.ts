import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
  const { ownerId, id } = resourceFields(input, ['ownerId', 'id'])

  return { ownerId, id }
}
