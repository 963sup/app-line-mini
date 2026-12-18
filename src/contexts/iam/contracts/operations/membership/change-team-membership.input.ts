import { ownershipTarget, teamId, versionedUser } from '../../ownership-input.ts'
import type { MembershipCommand } from '../../../application/ports/in/membership/change-team-membership.ts'

export function parseChangeTeamMembershipInput(value: unknown): MembershipCommand {
  const { accountId, data } = ownershipTarget(value)
  const { action } = data
  if (action !== 'grant' && action !== 'revoke') throw new Error('無效的成員操作')
  const role = data.role
  if (role !== undefined && (action !== 'grant' || (role !== 'member' && role !== 'maintainer')))
    throw new Error('無效的團隊角色')
  return {
    ...(role !== undefined && { role }),
    action,
    accountId,
    teamId: teamId(data.teamId),
    ...versionedUser(data),
  }
}
