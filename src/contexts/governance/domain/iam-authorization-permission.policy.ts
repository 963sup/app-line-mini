import { repositoryRoles } from './iam-authorization-role.model.ts'
import type { RepositoryBasePermission, RepositoryRole } from './iam-authorization-role.model.ts'

export type RepositoryGrants = {
  ownerId: string
  visibility?: {
    kind?: 'internal'
    enterpriseId?: string
    affiliationVersion?: number
  }
  directRoles?: Array<{ uid: string; role: RepositoryRole }>
  teamReads?: Array<{ id: string; incarnation: string; role?: RepositoryRole }>
}

/** IAM requires only scope, base policy and affiliation evidence. The source supplies roster decisions. */
export function resolveRepositoryRole<
  T extends {
    id: string
    enterpriseId?: string | null
    enterpriseAffiliationVersion?: number
    repositoryBasePermission?: RepositoryBasePermission
  },
>(
  eligibility: {
    isAccountMember: (subject: string, facts: T | undefined) => boolean
    mayManageOwners: (subject: string, facts: T) => boolean
    repositoryTeamIncarnations: (
      owner: string,
      subject: string,
      facts: T,
    ) => ReadonlyMap<string, string>
  },
  repository: RepositoryGrants,
  subject: string,
  account?: T,
  qualification?: { subject: string; enterprises: ReadonlySet<string> },
) {
  const { isAccountMember, mayManageOwners, repositoryTeamIncarnations } = eligibility
  const sources: Array<{
    source: 'owner' | 'direct' | 'base' | 'team' | 'internal'
    role: RepositoryRole
    teamId?: string
  }> = []
  // A foreign or non-organization snapshot cannot contribute any account-derived grant.
  const scoped =
    account?.id === repository.ownerId && repository.ownerId.startsWith('organization:')
      ? account
      : undefined
  const member = isAccountMember(subject, scoped)
  const owner =
    repository.ownerId === subject || Boolean(scoped && mayManageOwners(subject, scoped))
  if (owner) sources.push({ source: 'owner', role: 'admin' })
  for (const grant of repository.directRoles ?? [])
    if (grant.uid === subject) sources.push({ source: 'direct', role: grant.role })
  if (member && scoped) {
    if (scoped.repositoryBasePermission !== 'none')
      sources.push({ source: 'base', role: scoped.repositoryBasePermission ?? 'read' })
    if (repository.teamReads?.length) {
      const teams = repositoryTeamIncarnations(repository.ownerId, subject, scoped)
      for (const grant of repository.teamReads) {
        if (teams.get(grant.id) === grant.incarnation && grant.incarnation)
          sources.push({ source: 'team', teamId: grant.id, role: grant.role ?? 'read' })
      }
    }
  }
  const visibility = repository.visibility
  if (
    visibility?.kind === 'internal' &&
    scoped?.enterpriseId &&
    scoped.enterpriseId === visibility.enterpriseId &&
    (scoped.enterpriseAffiliationVersion ?? 0) === visibility.affiliationVersion &&
    qualification?.subject === subject &&
    qualification.enterprises.has(scoped.enterpriseId)
  ) {
    sources.push({ source: 'internal', role: 'read' })
  }
  const role = [...repositoryRoles]
    .reverse()
    .find((candidate) => sources.some((source) => source.role === candidate))
  return {
    role,
    owner,
    organizationMember: member,
    sources,
    outsideCollaborator:
      repository.ownerId.startsWith('organization:') &&
      !member &&
      sources.some((s) => s.source === 'direct'),
  }
}
