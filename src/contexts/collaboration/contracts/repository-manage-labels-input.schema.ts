import { resourceFields } from '../../../core/resource/resource-input.core.ts'
import { labelTarget } from './repository-label-target.schema.ts'
import { normalizeLabel } from '../domain/repository-label.model.ts'
import type { LabelWrite } from '../application/repository-manage-labels.out-port.ts'

export function parseManageLabelsInput(
  input: unknown,
): LabelWrite & { subject: string; repositoryId: string } {
  const { subject, repositoryId, id, action } = resourceFields(input, [
    'subject',
    'repositoryId',
    'id',
    'action',
  ])
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) throw new Error('標籤識別無效')
  const scope = { subject, repositoryId, id }
  if (action === 'assign' || action === 'unassign')
    return {
      ...scope,
      action,
      target: labelTarget(
        input && typeof input === 'object' && 'target' in input ? input.target : undefined,
      ),
    }
  if (
    !input ||
    typeof input !== 'object' ||
    !('version' in input) ||
    typeof input.version !== 'number' ||
    !Number.isSafeInteger(input.version) ||
    input.version < (action === 'create' ? 0 : 1)
  )
    throw new Error('標籤版本無效')
  const version = input.version
  if (action === 'delete') return { ...scope, action, version }
  if ((action !== 'create' && action !== 'edit') || (action === 'create' && version !== 0))
    throw new Error('無效標籤操作')
  const { name, color } = resourceFields(input, ['name', 'color'])
  const description = 'description' in input ? input.description : ''
  if (typeof description !== 'string' || description.length > 512 || name.length > 128)
    throw new Error('無效的標籤文字')
  return { ...scope, action, version, ...normalizeLabel({ name, color, description }), description }
}
