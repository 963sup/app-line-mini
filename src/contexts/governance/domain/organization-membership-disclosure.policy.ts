import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import { governedAccountKind } from './organization-account-governance-namespace.vo.ts'
import type { GovernedAccount } from './organization-account-governed-account.entity.ts'
import { rosterAuthority } from './organization-membership-access-directory.policy.ts'
import { effectiveMaintainers, isAccountMember } from './organization-membership.aggregate.ts'
import type { MembershipRoster } from './organization-membership.aggregate.ts'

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

  // Descendants contribute read-only roster evidence, never direct membership or roles.
  const inherited = new Map<string, Set<string>>()
  if (organization && team?.visible) {
    const seen = new Set([team.id])
    const eligible = new Set(state.members)
    const direct = new Set(team.members)
    const children = new Map<string | undefined, typeof teams>()
    for (const row of teams) {
      if (!row.visible) continue
      const siblings = children.get(row.parentTeamId) ?? []
      siblings.push(row)
      children.set(row.parentTeamId, siblings)
    }
    for (const parent of seen)
      for (const child of children.get(parent) ?? []) {
        if (seen.has(child.id)) continue
        seen.add(child.id)
        for (const uid of child.members) {
          if (!eligible.has(uid) || direct.has(uid)) continue
          const sources = inherited.get(uid) ?? new Set<string>()
          sources.add(child.name)
          inherited.set(uid, sources)
        }
      }
  }
  return {
    status: 'ok',
    ...(inherited.size && {
      inheritedMembers: [...inherited].map(([uid, sources]) => ({ uid, sources: [...sources] })),
    }),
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
