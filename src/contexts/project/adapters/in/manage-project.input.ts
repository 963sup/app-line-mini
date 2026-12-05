import { resourceFields } from '../../../../integrations/http/operation.ts'
import { organizationScope } from '../../../account/contracts/index.ts'
export function parseManageProject(value: unknown) {
  const { action, id } = resourceFields(value, ['action', 'id'])
  const target = { id, ...organizationScope(value) }
  if (action === 'close' || action === 'reopen') {
    const version =
      value && typeof value === 'object' && 'expectedVersion' in value
        ? value.expectedVersion
        : undefined
    if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 0)
      throw new Error('無效的專案版本')
    return { action, target, version } as const
  }
  if (action === 'delete') return { action, target } as const
  if (action !== 'rename') throw new Error('無效的資源操作')
  return { action, target, ...resourceFields(value, ['title']) } as const
}
