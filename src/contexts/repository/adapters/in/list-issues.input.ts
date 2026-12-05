import { expectedActor, resourceFields } from '../../../../integrations/http/operation.ts'

export function parse(input: unknown) {
  return { ...resourceFields(input, ['repositoryId']), ...expectedActor(input) }
}
