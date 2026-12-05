import { organizationScope } from '../../../account/contracts/index.ts'
import { resourceFields } from '../../../../integrations/http/operation.ts'

export function parseCreateProject(value: unknown) {
  return { ...resourceFields(value, ['title', 'requestId']), ...organizationScope(value) }
}
