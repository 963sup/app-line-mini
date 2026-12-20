export type EnterpriseTeamLinks = {
  linkedTeams?: Array<string>
  /** Organization version at link creation. */
  teamLinkVersions?: Record<string, number>
}

/** Each link has its own lifetime. Editing another link preserves this one's grants. */
export function nextLinkVersions(
  current: EnterpriseTeamLinks & { version: number },
  ids: Array<string>,
) {
  const previous = new Set(current.linkedTeams)
  return Object.fromEntries(
    ids.map((id) => [
      id,
      (previous.has(id) && current.teamLinkVersions?.[id]) || current.version + 1,
    ]),
  )
}

/** A repository-only binding retains the enterprise identity. It is never a local team. */
export type RepositoryLink = {
  id: string
  name: string
  ownerAccountId: string
  grantScope: string
  incarnation: string
  members: Array<string>
  visible?: boolean
}

export function repositoryLink(
  organization: EnterpriseTeamLinks & { id?: string },
  team: {
    id: string
    name?: string
    incarnation: string
    visible?: boolean
    ownerAccountId: string
    members: ReadonlyArray<string>
  },
  eligible: ReadonlySet<string>,
): RepositoryLink | undefined {
  const generation = organization.teamLinkVersions?.[team.id]
  if (
    !generation ||
    !Number.isSafeInteger(generation) ||
    generation < 1 ||
    !team.incarnation ||
    !organization.id?.startsWith('organization:') ||
    !team.id.startsWith(team.ownerAccountId + '/')
  )
    return
  return {
    id: team.id,
    name: team.name ?? team.id,
    ownerAccountId: team.ownerAccountId,
    grantScope: organization.id,
    incarnation: JSON.stringify([team.incarnation, generation]),
    members: team.members.filter((uid) => eligible.has(uid)),
    visible: team.visible,
  }
}
