import { ownershipTarget, teamId, versionedAccountTarget } from '../../contracts/ownership-input.ts'
import type { TeamCommand } from '../../application/commands/manage-teams.ts'

export function parse(value: unknown): TeamCommand {
  const { accountId, expectedVersion, data } = versionedAccountTarget(value)
  const { action, name } = data
  if (action === 'affiliate' || action === 'detach') return { accountId, expectedVersion, action, enterpriseId: ownershipTarget({ accountId: data.enterpriseId }).accountId }
  const id = teamId(data.teamId)
  if (action === 'link' || action === 'unlink' || action === 'delete') return { accountId, expectedVersion, action, teamId: id }
  if ((action !== 'create' && action !== 'rename') || typeof name !== 'string' || !name.trim() || name.trim().length > 120) throw new Error('無效的團隊操作')
  if (action === 'rename') return { action, accountId, expectedVersion, teamId: id, name: name.trim() }
  return { action, accountId, expectedVersion, teamId: id, name: name.trim(),
    parentTeamId: data.parentTeamId === undefined ? undefined : teamId(data.parentTeamId) }
}
