import { governedAccountKind } from '../ownership/governed-account.ts'

type TeamNode = { id: string; ownerAccountId: string; parentTeamId?: string }

export function reparentTeam<T extends TeamNode>(
  teams: readonly T[],
  accountId: string,
  teamId: string,
  parentTeamId: string | null,
): T[] | undefined {
  if (
    governedAccountKind(accountId) !== 'Organization' ||
    !teams.some((team) => team.id === teamId && team.ownerAccountId === accountId)
  )
    return undefined
  const seen = new Set([teamId])
  let parent: string | null | undefined = parentTeamId
  while (parent) {
    if (seen.has(parent)) return undefined
    seen.add(parent)
    const ancestor = teams.find((team) => team.id === parent && team.ownerAccountId === accountId)
    if (!ancestor) return undefined
    parent = ancestor.parentTeamId
  }
  return teams.map((team) => {
    if (team.id !== teamId) return team
    const updated = { ...team }
    if (parentTeamId) updated.parentTeamId = parentTeamId
    else delete updated.parentTeamId
    return updated
  })
}
