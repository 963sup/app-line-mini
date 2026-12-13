import { isEnterpriseId, isOrganizationId } from '../../account-selection.ts'
import { ownershipTarget, versionedAccountTarget, versionedUser } from '../../ownership-input.ts'
import type { OwnerCommand } from '../../../application/commands/ownership/manage-owners.ts'

export type OwnershipRequest = OwnerCommand | { action: 'inspect'; accountId: string }

export function parseManageOwnersInput(value: unknown): OwnershipRequest {
  const { data, accountId } = ownershipTarget(value)
  const action = data.action
  if (action === 'rename' || action === 'delete') {
    const { expectedVersion } = versionedAccountTarget(value)
    if (action === 'delete') return { action, accountId, expectedVersion }
    if (typeof data.name !== 'string' || !data.name.trim() || data.name.trim().length > 120)
      throw new Error('無效的帳戶名稱')
    return { action, accountId, expectedVersion, name: data.name.trim() }
  }
  if (action === 'inspect') return { action, accountId }
  if (action === 'create') {
    let organizationId: string | undefined
    if (isEnterpriseId(accountId)) {
      organizationId = ownershipTarget({ accountId: data.organizationId }).accountId
      if (!isOrganizationId(organizationId)) throw new Error('需要起始組織')
    }
    if (data.name === undefined) return { action, accountId, organizationId }
    if (typeof data.name !== 'string' || !data.name.trim() || data.name.trim().length > 120)
      throw new Error('無效的帳戶名稱')
    return { action, accountId, name: data.name.trim(), organizationId }
  }
  if (action !== 'grant' && action !== 'remove' && action !== 'transfer')
    throw new Error('未知的所有權操作')
  return { action, accountId, ...versionedUser(data) }
}
