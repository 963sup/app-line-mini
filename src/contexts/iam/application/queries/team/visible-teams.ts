import { canEnterTeam } from '../../../domain/relationship/access-team-entry.ts'
import { maintainsTeam } from '../../../domain/relationship/membership.ts'
import type { TeamManagement } from '../../ports/out/team/manage-teams.ts'
import type { TeamSummary } from '../../../contracts/index.ts'

export async function visibleTeams(
  subject: string,
  accountId: string,
  read: TeamManagement['read'],
  restrictEntry?: (
    subject: string,
    selectedAccountMembers: Array<string>,
    owner: Array<string>,
    team: Array<string>,
  ) => boolean,
  onListed?: (name: string) => void,
): Promise<Array<TeamSummary>> {
  const selectedAccount = await read(accountId)
  if (selectedAccount?.id !== accountId || !selectedAccount.members.includes(subject)) return []
  const enterprise =
    selectedAccount.kind === 'Organization' &&
    selectedAccount.enterpriseId &&
    selectedAccount.linkedTeams?.length
      ? await read(selectedAccount.enterpriseId)
      : undefined
  const result: Array<TeamSummary> = []
  for (const owner of [
    selectedAccount,
    enterprise?.kind === 'Enterprise' && enterprise.id === selectedAccount.enterpriseId
      ? enterprise
      : undefined,
  ]) {
    if (!owner) continue
    for (const team of owner.teams ?? []) {
      if (team.ownerAccountId !== owner.id) continue
      if (owner !== selectedAccount && !selectedAccount.linkedTeams?.includes(team.id)) continue
      if (
        canEnterTeam(subject, selectedAccount.members, owner.members, team.members) &&
        (!restrictEntry ||
          restrictEntry(
            subject,
            [...selectedAccount.members],
            [...owner.members],
            [...team.members],
          ))
      )
        result.push({
          id: team.id,
          name: team.name,
          ...(team.description && { description: team.description }),
          ...(maintainsTeam(subject, owner, team.id) && { maintainerVersion: owner.version }),
          ...(team.visible === true && { visible: true }),
          ownerAccountId: team.ownerAccountId,
          parentTeamId: team.parentTeamId,
        })
      else if (owner === selectedAccount && team.visible === true) onListed?.(team.name)
    }
  }
  const visibleIds = new Set(result.map((team) => team.id))
  return result.map((team) =>
    team.parentTeamId && !visibleIds.has(team.parentTeamId)
      ? { ...team, parentTeamId: undefined }
      : team,
  )
}
