import { isRepositoryRole } from '../../repository-role.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
import { isOrganizationId, isTeamId } from '../../../../account/contracts/index.ts'
import type {
  ChangeTeamGrant,
  SetBasePermission,
} from '../../../application/commands/access/access-policy.ts'

import type { NamedAccessCommand } from '../../../application/ports/out/access/named-access.ts'

export type OrganizationAccessRequest = { organizationId: string } & (
  | { action: 'inspect'; repositoryId?: string }
  | ({ action: 'set-base' } & SetBasePermission)
  | ({ action: 'grant' | 'revoke' } & ChangeTeamGrant)
)

export function parseManageAccessInput(
  input: unknown,
): NamedAccessCommand | OrganizationAccessRequest {
  const operation = resourceFields(input, ['action']).action
  if (
    operation === 'inspect-people' ||
    operation === 'inspect-direct' ||
    operation === 'set-role' ||
    operation === 'grant-direct' ||
    operation === 'revoke-direct'
  ) {
    const target = resourceFields(input, ['ownerId', 'repositoryId'])
    if (target.repositoryId.includes('/')) throw Error('無效的 Repository ID')
    if (operation === 'inspect-direct' || operation === 'inspect-people')
      return { ...target, action: operation }
    const { uid } = resourceFields(input, ['uid'])
    const version = (input as Record<string, unknown>).version
    if (
      uid.includes('/') ||
      typeof version !== 'number' ||
      !Number.isSafeInteger(version) ||
      version < 0
    )
      throw Error('無效的授權參數')
    if (operation === 'set-role') {
      const role = (input as Record<string, unknown>).role
      if (role !== null && !isRepositoryRole(role)) throw Error('無效的 Repository 角色')
      return { ...target, action: operation, uid, version, role }
    }
    return { ...target, action: operation, uid, version }
  }
  const { organizationId, action } = resourceFields(input, ['organizationId', 'action'])
  if (!isOrganizationId(organizationId)) throw Error('需要組織識別')
  if (action === 'inspect') {
    if (!Object.hasOwn(Object(input), 'repositoryId')) return { organizationId, action }
    const { repositoryId } = resourceFields(input, ['repositoryId'])
    if (repositoryId.includes('/')) throw Error('無效的 Repository ID')
    return { organizationId, action, repositoryId }
  }
  const { expectedVersion, permission } = input as Record<string, unknown>
  if (
    typeof expectedVersion !== 'number' ||
    !Number.isSafeInteger(expectedVersion) ||
    expectedVersion < 1
  )
    throw Error('無效的版本')
  const base = { organizationId, expectedVersion }
  if (action === 'set-base' && (permission === 'none' || isRepositoryRole(permission)))
    return { ...base, action, permission }
  if (action === 'grant' || action === 'revoke') {
    const { repositoryId, teamId } = resourceFields(input, ['repositoryId', 'teamId'])
    if (
      !repositoryId.includes('/') &&
      isTeamId(teamId) &&
      teamId.startsWith(organizationId + '/')
    ) {
      const { role, accessVersion } = input as Record<string, unknown>
      if (role !== undefined && !isRepositoryRole(role)) throw Error('無效團隊角色')
      if (
        accessVersion !== undefined &&
        (typeof accessVersion !== 'number' ||
          !Number.isSafeInteger(accessVersion) ||
          accessVersion < 0)
      )
        throw Error('無效授權版本')
      return { ...base, action, repositoryId, teamId, role, accessVersion }
    }
  }
  throw Error('無效的 Repository 授權操作')
}
