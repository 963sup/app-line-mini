export type RepositoryAccessState = {
  visibility?: { visible: boolean; kind?: 'internal' }
  archived?: boolean
  directReaders?: ReadonlyArray<string>
}

export function canReadPublicRepositorySummary(
  repository: Pick<RepositoryAccessState, 'visibility'>,
) {
  return repository.visibility?.kind !== 'internal' && repository.visibility?.visible === true
}

// Eligibility identifies a role. Source state determines which actions remain available.
export function repositoryActions(
  repository: RepositoryAccessState,
  subject: string,
  role: string | undefined,
) {
  const maintainRole = role === 'maintain' || role === 'admin'
  const writeRole = role === 'write' || maintainRole
  const triageRole = role === 'triage' || writeRole
  const canRead = role === 'read' || triageRole
  const summary = repository.directReaders?.includes(subject) === true
  return {
    publicSummary: canReadPublicRepositorySummary(repository),
    triageRole,
    writeRole,
    maintainRole,
    summaryOnly: summary && !canRead,
    canRead,
    canTriage: !repository.archived && triageRole,
    canWrite: !repository.archived && writeRole,
    canMaintain: !repository.archived && maintainRole,
    canManageAccess: role === 'admin',
  }
}
