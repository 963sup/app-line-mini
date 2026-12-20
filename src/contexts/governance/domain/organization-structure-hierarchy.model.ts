import { governedAccountKind } from './organization-account-governance-namespace.model.ts'

type TeamNode = { visible?: boolean; id: string; ownerAccountId: string; parentTeamId?: string }

/** Validate the proposed ancestry before either creating or moving a team. */
export function permitsTeamParent(
  teams: ReadonlyArray<TeamNode>,
  accountId: string,
  teamId: string,
  parentTeamId: string | null,
): boolean {
  if (governedAccountKind(accountId) !== 'Organization') return false
  const seen = new Set([teamId])
  let parent: string | null | undefined = parentTeamId
  while (parent) {
    if (seen.has(parent)) return false
    seen.add(parent)
    const ancestor = teams.find((team) => team.id === parent && team.ownerAccountId === accountId)
    if (!ancestor?.visible) return false
    parent = ancestor.parentTeamId
  }
  return true
}

/** Detaching validates the child without requiring its previous ancestry to be intact. */
export function reparentTeam<T extends TeamNode>(
  teams: ReadonlyArray<T>,
  accountId: string,
  teamId: string,
  parentTeamId: string | null,
): Array<T> | undefined {
  const child = teams.find((team) => team.id === teamId && team.ownerAccountId === accountId)
  if (
    !child ||
    (parentTeamId !== null && (!child.visible || !parentTeamId)) ||
    !permitsTeamParent(teams, accountId, teamId, parentTeamId)
  )
    return undefined
  return teams.map((team) => {
    if (team !== child) return team
    const updated = { ...team }
    if (parentTeamId) updated.parentTeamId = parentTeamId
    else delete updated.parentTeamId
    return updated
  })
}
