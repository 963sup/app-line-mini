import { changeEnterpriseAffiliation } from '../../../domain/team/enterprise-affiliation.ts'
import type { AffiliationChange } from '../../../domain/team/enterprise-affiliation.ts'
import { governedAccountKind } from '../../../domain/ownership/governed-account.ts'
import { permitsTeamParent, reparentTeam } from '../../../domain/team/parent-team.ts'
import type { TeamManagement, TeamStructure } from '../../ports/out/team/manage-teams.ts'

export type TeamCommand = { accountId: string; expectedVersion: number } & (
  | { action: 'create'; teamId: string; name: string; parentTeamId?: string }
  | { action: 'set-parent'; teamId: string; parentTeamId: string | null }
  | { action: 'rename'; teamId: string; name: string }
  | { action: 'delete'; teamId: string }
  | AffiliationChange
)

export async function manageTeams(
  subject: string,
  input: TeamCommand,
  services: TeamManagement,
): Promise<
  { status: 'ok'; version: number } | { status: 'forbidden' | 'conflict' | 'invalid' | 'not-found' }
> {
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
      !permitsTeamParent(teams, accountId, input.teamId, input.parentTeamId)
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
    const target = teams.find(
      (team) => team.id === input.teamId && team.ownerAccountId === accountId,
    )
    if (!target) return { status: 'not-found' }
    if (input.action === 'delete') {
      if (teams.some((team) => team.parentTeamId === input.teamId)) return { status: 'conflict' }
      return (await services.removeTeam(
        accountId,
        expectedVersion,
        input.teamId,
        teams.filter((team) => team !== target),
      ))
        ? { status: 'ok', version: expectedVersion + 1 }
        : { status: 'conflict' }
    }
    const { name } = input
    patch = { teams: teams.map((team) => (team === target ? { ...team, name } : team)) }
  } else {
    const enterpriseId = 'enterpriseId' in input ? input.enterpriseId : input.teamId.split('/')[0]
    if (state.kind !== 'Organization' || governedAccountKind(enterpriseId) !== 'Enterprise')
      return { status: 'invalid' }
    const enterprise = await services.read(enterpriseId)
    if (!enterprise || enterprise.kind !== 'Enterprise' || !services.mayManage(subject, enterprise))
      return { status: 'forbidden' }
    guard = { id: enterpriseId, version: enterprise.version }
    const decision = changeEnterpriseAffiliation(state, enterpriseId, enterprise.teams ?? [], input)
    if (decision.status !== 'ok') return { status: decision.status }
    patch = decision.patch
  }
  return (await services.save(accountId, expectedVersion, patch, guard))
    ? { status: 'ok', version: expectedVersion + 1 }
    : { status: 'conflict' }
}
