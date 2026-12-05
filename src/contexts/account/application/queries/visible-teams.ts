import type { TeamManagement } from '../ports/out/manage-teams.ts'
import type { TeamSummary } from '../../contracts/index.ts'

export async function visibleTeams(subject: string, accountId: string, read: TeamManagement['read'],
  canEnter: (subject: string, workspace: string[], owner: string[], team: string[]) => boolean): Promise<TeamSummary[]> {
  const workspace = await read(accountId)
  if (!workspace?.members.includes(subject)) return []
  const enterprise = workspace.enterpriseId && workspace.linkedTeams?.length ? await read(workspace.enterpriseId) : undefined
  const result: TeamSummary[] = []
  for (const owner of [workspace, enterprise]) {
    if (!owner) continue
    for (const team of owner.teams ?? []) {
      if (owner !== workspace && !workspace.linkedTeams?.includes(team.id)) continue
      if (canEnter(subject, workspace.members, owner.members, team.members))
        result.push({ id: team.id, name: team.name, ownerAccountId: team.ownerAccountId, parentTeamId: team.parentTeamId })
    }
  }
  const visibleIds = new Set(result.map(team => team.id))
  return result.map(team => team.parentTeamId && !visibleIds.has(team.parentTeamId) ? { ...team, parentTeamId: undefined } : team)
}
