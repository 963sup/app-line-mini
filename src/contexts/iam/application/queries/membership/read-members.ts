import { rosterAuthority } from '../../../domain/relationship/access-directory.ts'
import { governedAccountKind } from '../../../domain/relationship/governance-namespace.ts'
import { isAccountMember } from '../../../domain/relationship/membership.ts'
import type { TeamMembershipStore } from '../../ports/out/membership/change-team-membership.ts'

export type MembersQuery = { accountId: string; teamId?: string }

export async function readMembers(
  subject: string,
  { accountId, teamId }: MembersQuery,
  read: TeamMembershipStore['read'],
) {
  const kind = governedAccountKind(accountId)
  if (!kind) return { status: 'forbidden' } as const
  const state = await read(accountId)
  if (state?.id !== accountId) return { status: 'forbidden' } as const

  const teams = (state.teams ?? []).filter((team) => team.ownerAccountId === accountId)
  const team = teamId ? teams.find((entry) => entry.id === teamId) : undefined
  const authority = rosterAuthority(subject, state, team?.id)
  const owner = authority === 'owner'
  const organization = kind === 'Organization'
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
        maintainers:
          team.maintainers?.filter(
            (id) => team.members.includes(id) && state.members.includes(id),
          ) ?? [],
        canAssignRole: owner,
      }),
    members:
      team?.members ??
      (owner
        ? state.members
        : state.members.filter((id) => id === subject || state.publicMembers?.includes(id))),
    teams: teamId || !owner ? [] : teams.map(({ id, name }) => ({ id, name })),
  } as const
}
