import { labelTarget } from './label-target.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
export function parseReadLabelsInput(input: unknown) {
  const { subject, repositoryId } = resourceFields(input, ['subject', 'repositoryId'])
  const target =
    input && typeof input === 'object' && 'target' in input && input.target !== undefined
      ? labelTarget(input.target)
      : undefined
  return { subject, repositoryId, target }
}
