import { canAdvanceVersion } from '../../../../../core/resource/version.ts'
import { governedAccountKind } from '../account/governance-namespace.ts'
import type { GovernedAccount } from '../account/governed-account.ts'
import { rosterAuthority } from './access-directory.ts'
import { effectiveMaintainers, isAccountMember } from './membership.ts'
import type { MembershipRoster } from './membership.ts'

/** Remove disclosure alongside direct membership in the same versioned roster write. */
export function retainedPublicMembers(account: GovernedAccount, members: ReadonlyArray<string>) {
  return account.kind === 'Organization' && account.publicMembers
    ? { publicMembers: account.publicMembers.filter((id) => members.includes(id)) }
    : {}
}

/** Only the member can publish or hide their own direct organization membership. */
export function changeDisclosure(
  subject: string,
  state: GovernedAccount,
  input: { expectedVersion: number; userId: string; visible: boolean },
) {
  if (input.userId !== subject || state.kind !== 'Organization' || !isAccountMember(subject, state))
    return { status: 'forbidden' } as const
  if (state.version !== input.expectedVersion || !canAdvanceVersion(state.version))
    return { status: 'conflict' } as const
  const publicMembers = new Set(retainedPublicMembers(state, state.members).publicMembers)
  if (input.visible) publicMembers.add(subject)
  else publicMembers.delete(subject)
  return { status: 'ok' as const, publicMembers: [...publicMembers] }
}

/** Scope the roster to the reader before disclosing team existence or roles. */
export function disclosedRoster(subject: string, state: MembershipRoster, teamId?: string) {
  const teams = (state.teams ?? []).filter((team) => team.ownerAccountId === state.id)
  const team = teamId ? teams.find((entry) => entry.id === teamId) : undefined
  const authority = rosterAuthority(subject, state, team?.id)
  const owner = authority === 'owner'
  const organization = governedAccountKind(state.id) === 'Organization'
  const member = isAccountMember(subject, state)
  const self = organization && !teamId && member
  if (!authority && !self && !(member && team?.members.includes(subject)))
    return { status: 'forbidden' } as const
  if (teamId && !team) return { status: 'not-found' } as const

  return {
    status: 'ok',
    ...(!authority && { readOnly: true as const }),
    version: state.version,
    ...(self && { membershipPublic: state.publicMembers?.includes(subject) ?? false }),
    ...(team &&
      organization && {
        maintainers: effectiveMaintainers(team, state.members),
        canAssignRole: owner,
      }),
    members:
      team?.members.filter((uid) => state.members.includes(uid)) ??
      (owner
        ? state.members
        : state.members.filter((id) => id === subject || state.publicMembers?.includes(id))),
    teams: teamId || !owner ? [] : teams.map(({ id, name }) => ({ id, name })),
  } as const
}
