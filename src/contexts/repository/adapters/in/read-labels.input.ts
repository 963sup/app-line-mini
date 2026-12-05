import { labelTarget } from './label-target.ts'
import { resourceFields } from '../../../../integrations/http/operation.ts'
export function parse(input: unknown) {
  const { subject, repositoryId } = resourceFields(input, ['subject', 'repositoryId'])
  const target =
    input && typeof input === 'object' && 'target' in input && input.target !== undefined
      ? labelTarget(input.target)
      : undefined
  return { subject, repositoryId, target }
}
