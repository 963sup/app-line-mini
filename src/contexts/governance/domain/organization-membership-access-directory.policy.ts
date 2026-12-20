import { governedAccountKind } from './organization-account-governance-namespace.vo.ts'
import { mayManageOwners } from './organization-ownership.policy.ts'
import { maintainsTeam } from './organization-membership.aggregate.ts'
import type { MembershipRoster } from './organization-membership.aggregate.ts'

/** Team maintainers manage membership. Only direct owners may assign roles. */
export function rosterAuthority(subject: string, state: MembershipRoster, teamId?: string) {
  if (!governedAccountKind(state.id)) return
  if (mayManageOwners(subject, state)) return 'owner'
  if (teamId && maintainsTeam(subject, state, teamId)) return 'maintainer'
}

export function canEnterAccount(subject: string, memberId: string) {
  return subject === memberId
}

export function canEnterTeam(
  subject: string,
  selectedAccountMembers: ReadonlyArray<string>,
  ownerMembers: ReadonlyArray<string>,
  teamMembers: ReadonlyArray<string>,
) {
  return (
    selectedAccountMembers.includes(subject) &&
    ownerMembers.includes(subject) &&
    teamMembers.includes(subject)
  )
}
