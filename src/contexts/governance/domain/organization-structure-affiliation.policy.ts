import { nextLinkVersions } from './organization-structure-repository-links.policy.ts'
import type { EnterpriseTeamLinks } from './organization-structure-repository-links.policy.ts'

/** Affiliation and enterprise team references belong to the Organization. */
export type EnterpriseAffiliation = EnterpriseTeamLinks & {
  enterpriseId?: string | null
  enterpriseAffiliationVersion?: number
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
  if ('enterpriseId' in change) {
    if (change.enterpriseId !== enterpriseId) return { status: 'invalid' }
    if (change.action === 'affiliate')
      return organization.enterpriseId
        ? { status: 'conflict' }
        : { status: 'ok', patch: { enterpriseId, linkedTeams: [] } }
    return organization.enterpriseId === enterpriseId
      ? { status: 'ok', patch: { enterpriseId: null, linkedTeams: [] } }
      : { status: 'not-found' }
  }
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

/** Derive generations from the same versioned snapshot as the affiliation write. */
export function affiliationChange(
  current: EnterpriseAffiliation & { version: number },
  patch: Affiliation,
) {
  return {
    ...(Object.hasOwn(patch, 'enterpriseId') &&
      patch.enterpriseId !== current.enterpriseId && {
        enterpriseAffiliationVersion: current.version + 1,
      }),
    ...(patch.linkedTeams && { teamLinkVersions: nextLinkVersions(current, patch.linkedTeams) }),
  }
}
