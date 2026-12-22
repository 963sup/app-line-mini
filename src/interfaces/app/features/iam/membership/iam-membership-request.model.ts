import { grantMemberContract } from '../../../../../contexts/governance/contracts/organization-membership-grant-member.contract'
import { addMemberContract } from '../../../../../contexts/governance/contracts/organization-membership-add-member.contract'
import { removeMemberContract } from '../../../../../contexts/governance/contracts/organization-membership-remove-member.contract'
import { revokeMemberContract } from '../../../../../contexts/governance/contracts/organization-membership-revoke-member.contract'

type Address = { username: string; slug: string | null }
export function membershipRequest(
  change: {
    accountId: string
    teamId?: string
    userId: string
    remove: boolean
    visible?: boolean
    role?: 'member' | 'maintainer'
    version: number
  },
  owner: Address | null,
  user: Address | null,
) {
  const { accountId, teamId, visible, remove, role, version } = change
  if (!accountId.startsWith('organization:') || visible !== undefined || !user || !owner) return
  if (teamId && (!teamId.startsWith(accountId + '/') || !owner.slug)) return
  const { http } = teamId
    ? remove
      ? revokeMemberContract
      : grantMemberContract
    : remove
      ? removeMemberContract
      : addMemberContract
  const path = http.path
    .replace('$org', encodeURIComponent(owner.username))
    .replace('$username', encodeURIComponent(user.username))
    .replace('$team_slug', encodeURIComponent(owner.slug ?? ''))
  return { path, method: http.method, version, body: remove || !role ? {} : { role } }
}
