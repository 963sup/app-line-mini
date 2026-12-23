import { resolveRepositoryRole } from '../../governance/contracts/iam-public.api.ts'
import { repositoryActions } from '../domain/repository-access.policy.ts'
import type { RepositoryAccessFacts } from '../../governance/contracts/organization-public.api.ts'
import type { RepositoryGrants } from '../../governance/contracts/iam-public.api.ts'
import type { RepositoryAccessState } from '../domain/repository-access.policy.ts'

type RepositoryAccess = RepositoryGrants & RepositoryAccessState

export function effectiveRepositoryPermission(
  repository: RepositoryAccess,
  subject: string,
  account?: RepositoryAccessFacts,
  qualification?: { subject: string; enterprises: ReadonlySet<string> },
) {
  const eligibility = resolveRepositoryRole(repository, subject, account, qualification)
  return { ...eligibility, ...repositoryActions(repository, subject, eligibility.role) }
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

/** Direct access provides no right to browse the owning organization. */
export function outsideRepositoryEntry(
  id: string,
  repository: RepositoryAccess & { name: string },
  subject: string,
  account?: RepositoryAccessFacts,
) {
  const permission = effectiveRepositoryPermission(repository, subject, account)
  if (!permission.outsideCollaborator || !permission.canRead || !permission.role) return []
  return [{ id, ownerId: repository.ownerId, name: repository.name, role: permission.role }]
}
