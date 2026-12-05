import { platformTeams } from '../adapters/out/change-team-membership.server'

export async function perform(
  actor: { subject: string },
  { accountId, teamId }: { accountId: string; teamId?: string },
) {
  const store = await platformTeams()
  const state = await store.read(accountId)
  if (!state || !store.mayManage(actor.subject, state)) return { status: 'forbidden' } as const

  const team = teamId ? state.teams?.find((entry) => entry.id === teamId) : undefined
  if (teamId && !team) return { status: 'not-found' } as const

  return {
    status: 'ok',
    version: state.version,
    members: team?.members ?? state.members,
    teams: teamId ? [] : (state.teams ?? []).map(({ id, name }) => ({ id, name })),
  } as const
}
