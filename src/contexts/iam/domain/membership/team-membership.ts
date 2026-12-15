export type TeamMembership = {
  id: string
  name: string
  ownerAccountId: string
  members: string[]
}

/** Team assignment requires the target to be in the account roster at the same version. */
export function updateTeamMembership(
  teams: readonly TeamMembership[],
  accountId: string,
  accountMembers: readonly string[],
  action: 'grant' | 'revoke',
  teamId: string,
  userId: string,
) {
  const team = teams.find((entry) => entry.id === teamId && entry.ownerAccountId === accountId)
  if (!team || !accountMembers.includes(userId)) return
  const members = new Set(team.members)
  if (action === 'grant') members.add(userId)
  else members.delete(userId)
  return teams.map((entry) => (entry === team ? { ...entry, members: [...members] } : entry))
}
