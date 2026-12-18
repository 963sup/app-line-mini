import { isAccountMember } from './membership.ts'
import { mayManageOwners } from './ownership.ts'

import { repositoryRoles } from './role.ts'
import type { RepositoryBasePermission, RepositoryRole } from './role.ts'

/** Current account facts must identify the source account, not just its version or roster. */
export type RepositoryAccessFacts = {
  id: string
  members: Array<string>
  directOwners: Array<string>
  enterpriseId?: string | null
  enterpriseAffiliationVersion?: number
  repositoryBasePermission?: RepositoryBasePermission
  repositoryLinks?: Array<{
    id: string
    grantScope: string
    members: Array<string>
    incarnation: string
  }>
  teams?: Array<{
    id: string
    incarnation?: string
    parentTeamId?: string
    ownerAccountId: string
    members: Array<string>
  }>
}

/**
 * Resolve grant-bearing teams from one roster snapshot. A team filter starts
 * only at a direct membership. Ancestors confer repository access, not membership.
 */
export function repositoryTeamIncarnations(
  ownerId: string,
  subject: string,
  account?: RepositoryAccessFacts,
  teamId?: string,
) {
  const result = new Map<string, string>()
  if (account?.id !== ownerId || !isAccountMember(subject, account)) return result
  for (const link of account.repositoryLinks ?? []) {
    if (
      link.grantScope === ownerId &&
      (!teamId || teamId === link.id) &&
      link.members.includes(subject)
    )
      result.set(link.id, link.incarnation)
  }
  if (!account.teams) return result
  const teams = new Map(
    account.teams.filter((t) => t.ownerAccountId === ownerId).map((t) => [t.id, t]),
  )
  for (const team of teams.values()) {
    if ((teamId && team.id !== teamId) || !team.members.includes(subject)) continue
    result.set(team.id, team.incarnation ?? team.id)
    if (!ownerId.startsWith('organization:')) continue
    // A broken or cyclic chain cannot establish inherited access.
    const ancestors = new Set<typeof team>()
    let parent = team.parentTeamId
    while (parent) {
      const next = teams.get(parent)
      if (!next || ancestors.has(next)) break
      ancestors.add(next)
      parent = next.parentTeamId
    }
    if (!parent)
      for (const ancestor of ancestors) result.set(ancestor.id, ancestor.incarnation ?? ancestor.id)
  }
  return result
}

type RepositoryAccess = {
  ownerId: string
  visibility?: {
    visible: boolean
    kind?: 'internal'
    enterpriseId?: string
    affiliationVersion?: number
  }
  archived?: boolean
  directReaders?: ReadonlyArray<string>
  directRoles?: Array<{ uid: string; role: RepositoryRole }>
  teamReads?: Array<{ id: string; incarnation: string; role?: RepositoryRole }>
}

export function canReadPublicRepositorySummary(repository: Pick<RepositoryAccess, 'visibility'>) {
  return repository.visibility?.kind !== 'internal' && repository.visibility?.visible === true
}

export function effectiveRepositoryPermission(
  repository: RepositoryAccess,
  subject: string,
  account?: RepositoryAccessFacts,
  qualification?: { subject: string; enterprises: ReadonlySet<string> },
) {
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

/**
 * 以同一份當前授權事實判斷完整庫讀權。摘要讀權由摘要查詢另行判斷。
 * @param _directReaders - 僅保留舊呼叫簽名，傳入的摘要名單不參與授權。
 */
export function canReadRepository(
  repository: RepositoryAccess,
  subject: string,
  account?: RepositoryAccessFacts,
  _directReaders: ReadonlyArray<string> = [],
) {
  return effectiveRepositoryPermission(repository, subject, account).canRead
}
