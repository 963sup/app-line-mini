import { mayManageOwners } from '../../../domain/authorization/effective-owner.ts'
import type { TeamMembershipStore } from '../../ports/out/membership/change-team-membership.ts'

export type MembersQuery = { accountId: string; teamId?: string }

export async function readMembers(
  subject: string,
  { accountId, teamId }: MembersQuery,
  read: TeamMembershipStore['read'],
) {
  const state = await read(accountId)
  if (!state) return { status: 'forbidden' } as const

  const team = teamId ? state.teams?.find((entry) => entry.id === teamId) : undefined
  const manages = mayManageOwners(subject, state)
  if (
    !manages &&
    !(
      team &&
      state.members.includes(subject) &&
      team.members.includes(subject) &&
      team.ownerAccountId === accountId
    )
  )
    return { status: 'forbidden' } as const
  if (teamId && !team) return { status: 'not-found' } as const

  return {
    status: 'ok',
    ...(!manages && { readOnly: true as const }),
    version: state.version,
    members: team?.members ?? state.members,
    teams: teamId ? [] : (state.teams ?? []).map(({ id, name }) => ({ id, name })),
  } as const
}
