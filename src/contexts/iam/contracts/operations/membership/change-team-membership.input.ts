import { ownershipTarget, teamId, versionedUser } from '../../../../account/contracts/index.ts'
import type { MembershipCommand } from '../../../application/commands/membership/change-team-membership.ts'

export function parseChangeTeamMembershipInput(value: unknown): MembershipCommand {
  const { accountId, data } = ownershipTarget(value)
  const { action } = data
  if (action !== 'grant' && action !== 'revoke') throw new Error('無效的成員操作')
  return { action, accountId, teamId: teamId(data.teamId), ...versionedUser(data) }
}
