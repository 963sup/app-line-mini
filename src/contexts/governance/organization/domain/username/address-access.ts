import type { GovernedAccount } from '../account/governed-account.ts'
import { governedAccountKind } from '../account/governance-namespace.ts'
import { canEnterTeam } from '../membership/access-directory.ts'
import { mayManageOwners } from '../ownership/ownership.ts'
import { isAccountMember } from '../membership/membership.ts'
import { canReadPublicProfile } from '../account/access-account.ts'
import type { UsernameTarget } from './username.ts'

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
  const allowed =
    action !== 'resolve' && governedAccountKind(ownerId) === 'Enterprise'
      ? mayManageOwners(subject, account)
      : canEnterTeam(subject, account.members, account.members, team.members)
  if (allowed) return team.incarnation ?? team.id
}
