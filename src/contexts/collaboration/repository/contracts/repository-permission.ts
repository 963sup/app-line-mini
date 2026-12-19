import { resolveRepositoryRole } from '../../../governance/iam/contracts/index.ts'
import { repositoryActions } from '../domain/repository/access.ts'
import type { RepositoryAccessFacts } from '../../../governance/organization/contracts/index.ts'
import type { RepositoryGrants } from '../../../governance/iam/contracts/index.ts'
import type { RepositoryAccessState } from '../domain/repository/access.ts'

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
