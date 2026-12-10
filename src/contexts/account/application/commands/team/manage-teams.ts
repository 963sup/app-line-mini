import { reparentTeam } from '../../../domain/team/parent-team.ts'
import type { TeamManagement, TeamStructure } from '../../ports/out/team/manage-teams.ts'

export type TeamCommand = { accountId: string; expectedVersion: number } & (
  | { action: 'create'; teamId: string; name: string; parentTeamId?: string }
  | { action: 'set-parent'; teamId: string; parentTeamId: string | null }
  | { action: 'rename'; teamId: string; name: string }
  | { action: 'delete'; teamId: string }
  | { action: 'affiliate' | 'detach'; enterpriseId: string }
  | { action: 'link' | 'unlink'; teamId: string }
)

export async function manageTeams(subject: string, input: TeamCommand, services: TeamManagement) {
  const { accountId, expectedVersion } = input
  const state = await services.read(accountId)
  if (!state || !services.mayManage(subject, state)) return { status: 'forbidden' }
  if (state.version !== expectedVersion) return { status: 'conflict' }
  let patch: TeamStructure
  let guard: { id: string; version: number } | undefined
  if (input.action === 'create') {
    const teams = state.teams ?? []
    if (!input.teamId.startsWith(accountId + '/')) return { status: 'invalid' }
    if (teams.some((team) => team.id === input.teamId)) return { status: 'conflict' }
    if (
      input.parentTeamId &&
      (!accountId.startsWith('organization:') ||
        !teams.some((team) => team.id === input.parentTeamId))
    )
      return { status: 'invalid' }
    patch = {
      teams: [
        ...teams,
        {
          id: input.teamId,
          name: input.name,
          ownerAccountId: accountId,
          ...(input.parentTeamId && { parentTeamId: input.parentTeamId }),
          incarnation: crypto.randomUUID(),
          members: [subject],
        },
      ],
    }
  } else if (input.action === 'set-parent') {
    const teams = state.teams ?? []
    const updated = reparentTeam(teams, accountId, input.teamId, input.parentTeamId)
    if (!updated) return { status: 'invalid' }
    patch = { teams: updated }
  } else if (input.action === 'rename' || input.action === 'delete') {
    const teams = state.teams ?? []
    if (!teams.some((team) => team.id === input.teamId)) return { status: 'not-found' }
    if (input.action === 'delete') {
      if (teams.some((team) => team.parentTeamId === input.teamId)) return { status: 'conflict' }
      return (await services.removeTeam(
        accountId,
        expectedVersion,
        input.teamId,
        teams.filter((team) => team.id !== input.teamId),
      ))
        ? { status: 'ok', version: expectedVersion + 1 }
        : { status: 'conflict' }
    }
    const { name } = input
    patch = { teams: teams.map((team) => (team.id === input.teamId ? { ...team, name } : team)) }
  } else {
    const enterpriseId = 'enterpriseId' in input ? input.enterpriseId : input.teamId.split('/')[0]
    if (!accountId.startsWith('organization:') || !enterpriseId.startsWith('enterprise:'))
      return { status: 'invalid' }
    const enterprise = await services.read(enterpriseId)
    if (!enterprise || !services.mayManage(subject, enterprise)) return { status: 'forbidden' }
    guard = { id: enterpriseId, version: enterprise.version }
    if (input.action === 'affiliate') {
      if (state.enterpriseId) return { status: 'conflict' }
      patch = { enterpriseId }
    } else if (input.action === 'detach') {
      if (state.enterpriseId !== enterpriseId) return { status: 'not-found' }
      patch = { enterpriseId: null, linkedTeams: [] }
    } else if ('teamId' in input) {
      if (input.action === 'unlink') {
        if (state.enterpriseId !== enterpriseId || !state.linkedTeams?.includes(input.teamId))
          return { status: 'not-found' }
        patch = { linkedTeams: state.linkedTeams.filter((id) => id !== input.teamId) }
      } else {
        if (
          state.enterpriseId !== enterpriseId ||
          !enterprise.teams?.some((team) => team.id === input.teamId)
        )
          return { status: 'invalid' }
        if (state.linkedTeams?.includes(input.teamId)) return { status: 'conflict' }
        patch = { linkedTeams: [...(state.linkedTeams ?? []), input.teamId] }
      }
    } else {
      return { status: 'invalid' }
    }
  }
  return (await services.save(accountId, expectedVersion, patch, guard))
    ? { status: 'ok', version: expectedVersion + 1 }
    : { status: 'conflict' }
}
