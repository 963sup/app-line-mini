import type { GovernedAccount } from './organization-account-governed-account.entity.ts'
import { governedAccountKind } from './organization-account-governance-namespace.vo.ts'
import { canEnterTeam } from './organization-membership-access-directory.policy.ts'
import { mayManageOwners } from './organization-ownership.policy.ts'
import { isAccountMember, maintainsTeam } from './organization-membership.aggregate.ts'
import { canReadPublicProfile } from './organization-account-access-account.policy.ts'
import type { UsernameTarget } from './organization-account-addressing.aggregate.ts'

/** Viewing an address does not grant management rights. Consumers may still narrow access. */
export function canResolveUsername(
  subject: string,
  target: UsernameTarget,
  roster?: { members: ReadonlyArray<string> },
) {
  return target.kind === 'User' ? canReadPublicProfile(subject) : isAccountMember(subject, roster)
}

/** Bind roster, qualified team and incarnation to one owner. Enterprise maintenance uses direct ownership. */
export function teamAddressGeneration(
  subject: string,
  ownerId: string,
  id: string,
  account: Pick<GovernedAccount, 'id' | 'teams' | 'members' | 'directOwners'> | undefined,
  action: 'resolve' | 'read' | 'change',
) {
  if (account?.id !== ownerId) return
  const team = account.teams?.find(
    (entry) => entry.ownerAccountId === ownerId && entry.id === ownerId + '/' + id,
  )
  if (!team) return
  const member = canEnterTeam(subject, account.members, account.members, team.members)
  const allowed =
    action === 'resolve'
      ? member
      : mayManageOwners(subject, account) ||
        (governedAccountKind(ownerId) === 'Organization' &&
          (action === 'change' ? maintainsTeam(subject, account, team.id) : member))
  if (allowed) return team.incarnation
}
