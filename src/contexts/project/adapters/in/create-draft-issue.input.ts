import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
  return resourceFields(input, ['subject', 'projectId', 'requestId', 'title'])
}
