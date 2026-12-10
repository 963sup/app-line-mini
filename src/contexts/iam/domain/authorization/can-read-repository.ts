import { mayManageOwners } from './effective-owner.ts'

const repositoryRoles = ['read', 'triage', 'write', 'maintain', 'admin'] as const
export type RepositoryRole = (typeof repositoryRoles)[number]

export type RepositoryAccessFacts = {
  members: string[]
  directOwners: string[]
  repositoryBasePermission?: 'none' | RepositoryRole
  teams?: { id: string; incarnation?: string; ownerAccountId: string; members: string[] }[]
}

type RepositoryAccess = {
  ownerId: string
  visibility?: { visible: boolean }
  archived?: boolean
  directReaders?: readonly string[]
  directRoles?: { uid: string; role: RepositoryRole }[]
  teamReads?: { id: string; incarnation: string; role?: RepositoryRole }[]
}

export function canReadPublicRepositorySummary(repository: Pick<RepositoryAccess, 'visibility'>) {
  return repository.visibility?.visible === true
}

export function effectiveRepositoryPermission(
  repository: RepositoryAccess,
  subject: string,
  account?: RepositoryAccessFacts,
) {
  const sources: {
    source: 'owner' | 'direct' | 'base' | 'team'
    role: RepositoryRole
    teamId?: string
  }[] = []
  const member = account?.members.includes(subject) === true
  const owner =
    repository.ownerId === subject || Boolean(account && mayManageOwners(subject, account))
  if (owner) sources.push({ source: 'owner', role: 'admin' })
  for (const grant of repository.directRoles ?? [])
    if (grant.uid === subject) sources.push({ source: 'direct', role: grant.role })
  if (member && account) {
    if (account.repositoryBasePermission !== 'none')
      sources.push({ source: 'base', role: account.repositoryBasePermission ?? 'read' })
    for (const grant of repository.teamReads ?? []) {
      if (
        account.teams?.some(
          (team) =>
            team.ownerAccountId === repository.ownerId &&
            team.id === grant.id &&
            (team.incarnation ?? team.id) === grant.incarnation &&
            team.members.includes(subject),
        )
      )
        sources.push({ source: 'team', teamId: grant.id, role: grant.role ?? 'read' })
    }
  }
  const role = [...repositoryRoles]
    .reverse()
    .find((candidate) => sources.some((source) => source.role === candidate))
  const triageRole = Boolean(role && role !== 'read')
  const maintainRole = role === 'maintain' || role === 'admin'
  const writeRole = role === 'write' || maintainRole
  const summary = repository.directReaders?.includes(subject) === true
  return {
    role,
    owner,
    organizationMember: member,
    publicSummary: canReadPublicRepositorySummary(repository),
    sources,
    triageRole,
    writeRole,
    maintainRole,
    summaryOnly: summary && !role,
    canRead: Boolean(role),
    canTriage: !repository.archived && triageRole,
    canWrite: !repository.archived && writeRole,
    canMaintain: !repository.archived && maintainRole,
    canManageAccess: role === 'admin',
    outsideCollaborator:
      repository.ownerId.startsWith('organization:') &&
      !member &&
      sources.some((s) => s.source === 'direct'),
  }
}

export function canReadRepository(
  repository: RepositoryAccess,
  subject: string,
  account?: RepositoryAccessFacts,
  directReaders: readonly string[] = [],
) {
  return (
    effectiveRepositoryPermission(repository, subject, account).canRead ||
    directReaders.includes(subject)
  )
}
