import { isAccountMember, mayManageOwners } from './effective-owner.ts'

import { repositoryRoles } from './repository-role.ts'
import type { RepositoryRole } from './repository-role.ts'

export type RepositoryAccessFacts = {
  members: Array<string>
  directOwners: Array<string>
  repositoryBasePermission?: 'none' | RepositoryRole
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
  if (!account?.teams || !isAccountMember(subject, account)) return result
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
  visibility?: { visible: boolean }
  archived?: boolean
  directReaders?: ReadonlyArray<string>
  directRoles?: Array<{ uid: string; role: RepositoryRole }>
  teamReads?: Array<{ id: string; incarnation: string; role?: RepositoryRole }>
}

export function canReadPublicRepositorySummary(repository: Pick<RepositoryAccess, 'visibility'>) {
  return repository.visibility?.visible === true
}

/** 依目前的庫與帳戶快照計算角色來源及操作資格。摘要授權不提供完整庫讀權。 */
export function effectiveRepositoryPermission(
  repository: RepositoryAccess,
  subject: string,
  account?: RepositoryAccessFacts,
) {
  const sources: Array<{
    source: 'owner' | 'direct' | 'base' | 'team'
    role: RepositoryRole
    teamId?: string
  }> = []
  const member = isAccountMember(subject, account)
  const owner =
    repository.ownerId === subject || Boolean(account && mayManageOwners(subject, account))
  if (owner) sources.push({ source: 'owner', role: 'admin' })
  for (const grant of repository.directRoles ?? [])
    if (grant.uid === subject) sources.push({ source: 'direct', role: grant.role })
  if (member && account) {
    if (account.repositoryBasePermission !== 'none')
      sources.push({ source: 'base', role: account.repositoryBasePermission ?? 'read' })
    const teams = repository.teamReads?.length
      ? repositoryTeamIncarnations(repository.ownerId, subject, account)
      : undefined
    for (const grant of repository.teamReads ?? []) {
      if (teams?.get(grant.id) === grant.incarnation && grant.incarnation)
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

/** 單次判定的結果。角色與可執行操作可能因封存而不同，來源異動後須重新計算。 */
export type EffectiveRepositoryPermission = ReturnType<typeof effectiveRepositoryPermission>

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
