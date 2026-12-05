import { ownershipTarget, versionedAccountTarget, versionedUser } from '../../contracts/ownership-input.ts'
import type { OwnerCommand } from '../../application/commands/manage-owners.ts'

export function parse(value: unknown): OwnerCommand {
  const { data, accountId } = ownershipTarget(value)
  const action = data.action
  if (action === 'rename' || action === 'delete') {
    const { expectedVersion } = versionedAccountTarget(value)
    if (action === 'delete') return { action, accountId, expectedVersion }
    if (typeof data.name !== 'string' || !data.name.trim() || data.name.trim().length > 120) throw new Error('無效的帳戶名稱')
    return { action, accountId, expectedVersion, name: data.name.trim() }
  }
  if (action === 'inspect') return { action, accountId }
  if (action === 'create') {
    let organizationId: string | undefined
    if (accountId.startsWith('enterprise:')) {
      organizationId = ownershipTarget({ accountId: data.organizationId }).accountId
      if (!organizationId.startsWith('organization:')) throw new Error('需要起始組織')
    }
    if (data.name === undefined) return { action, accountId, organizationId }
    if (typeof data.name !== 'string' || !data.name.trim() || data.name.trim().length > 120) throw new Error('無效的帳戶名稱')
    return { action, accountId, name: data.name.trim(), organizationId }
  }
  if (action !== 'grant' && action !== 'remove' && action !== 'transfer') throw new Error('未知的所有權操作')
  return { action, accountId, ...versionedUser(data) }
}
