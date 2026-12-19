import type { TransactionScope } from '../../../../../../core/transaction/scope.ts'
import type { CollaborationResourceKind } from '../../../domain/repository/collaboration-event.ts'
import type { VersionReader } from '../../ports/out/version-control/store.ts'
import { readPullNotificationSource } from '../version-control/read-version-control.ts'

type Source = {
  repositoryId: string
  ownerId: string
  repositoryName: string
  number: number
  title: string
}

/** A Thread is only a reference. Reauthorize its current source and require the same repository. */
export async function readVisibleCollaborationSource(
  scope: TransactionScope,
  kind: CollaborationResourceKind,
  repositoryId: string,
  resourceId: string,
  subject: string,
  sources: {
    issue: (scope: TransactionScope, id: string, subject: string) => Promise<Source | undefined>
    discussion: (
      scope: TransactionScope,
      repositoryId: string,
      id: string,
      subject: string,
    ) => Promise<Source | undefined>
    repository: (
      scope: TransactionScope,
      id: string,
      subject: string,
    ) => Promise<{ ownerId: string; name: string } | undefined>
    versions: (scope: TransactionScope) => VersionReader
  },
) {
  if (kind === 'issue') {
    const issue = await sources.issue(scope, resourceId, subject)
    return issue?.repositoryId === repositoryId ? issue : undefined
  }
  if (kind === 'discussion') return sources.discussion(scope, repositoryId, resourceId, subject)
  const repo = await sources.repository(scope, repositoryId, subject)
  if (!repo) return undefined
  const pull = await readPullNotificationSource(
    sources.versions(scope),
    repositoryId,
    resourceId,
    subject,
  )
  return pull && { ...pull, repositoryId, ownerId: repo.ownerId, repositoryName: repo.name }
}

type Participants = (
  scope: TransactionScope,
  repositoryId: string,
  resourceId: string,
  occurredAt: number,
  revision: number,
  after?: string,
) => Promise<{ recipients: Array<string>; next?: string }>

/** Pull participants are already captured by the bounded source write plan. */
export function readCollaborationParticipantPage(
  kind: CollaborationResourceKind,
  issue: Participants,
  discussion: Participants,
  ...args: Parameters<Participants>
): ReturnType<Participants> {
  if (kind === 'pull') return Promise.resolve({ recipients: [] })
  return kind === 'issue' ? issue(...args) : discussion(...args)
}
