/** Affiliation and enterprise team references belong to the Organization. */
export type EnterpriseAffiliation = {
  enterpriseId?: string | null
  enterpriseAffiliationVersion?: number
  linkedTeams?: Array<string>
  /** Organization version at link creation. Pre-existing links use generation zero. */
  teamLinkVersions?: Record<string, number>
}

export type AffiliationChange =
  | { action: 'affiliate' | 'detach'; enterpriseId: string }
  | { action: 'link' | 'unlink'; teamId: string }

type Affiliation = Pick<EnterpriseAffiliation, 'enterpriseId' | 'linkedTeams'>

/** Organization affiliation scopes all enterprise team links. Detaching clears them together. */
export function changeEnterpriseAffiliation(
  organization: Affiliation,
  enterpriseId: string,
  enterpriseTeams: ReadonlyArray<{ id: string; ownerAccountId: string }>,
  change: AffiliationChange,
): { status: 'ok'; patch: Affiliation } | { status: 'conflict' | 'invalid' | 'not-found' } {
  if (change.action === 'affiliate')
    return organization.enterpriseId
      ? { status: 'conflict' }
      : { status: 'ok', patch: { enterpriseId } }
  if (change.action === 'detach')
    return organization.enterpriseId === enterpriseId
      ? { status: 'ok', patch: { enterpriseId: null, linkedTeams: [] } }
      : { status: 'not-found' }
  if (!('teamId' in change)) return { status: 'invalid' }
  const { teamId } = change
  const linkedTeams = organization.linkedTeams ?? []
  if (change.action === 'unlink')
    return organization.enterpriseId === enterpriseId && linkedTeams.includes(teamId)
      ? { status: 'ok', patch: { linkedTeams: linkedTeams.filter((id) => id !== teamId) } }
      : { status: 'not-found' }
  if (
    organization.enterpriseId !== enterpriseId ||
    !enterpriseTeams.some((team) => team.id === teamId && team.ownerAccountId === enterpriseId)
  )
    return { status: 'invalid' }
  if (linkedTeams.includes(teamId)) return { status: 'conflict' }
  return { status: 'ok', patch: { linkedTeams: [...linkedTeams, teamId] } }
}
