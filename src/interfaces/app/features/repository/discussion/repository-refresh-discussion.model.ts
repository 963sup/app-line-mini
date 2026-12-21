import type { QueryClient } from '@tanstack/react-query'
import type { DiscussionCommand } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import type { RepositoryScope } from '../../../query/query-repository-scope.model.ts'
import { refreshFamilies } from '../../../query/query-refresh.model.ts'
import { repositoryKeys } from '../repository-query-keys.model.ts'
import { refreshIssue } from '../issue/repository-refresh-issue.model.ts'

/** Recheck the selected thread and affected projections even when the write response was lost. */
export async function refreshDiscussion(
  cache: QueryClient,
  scope: RepositoryScope,
  number: number | undefined,
  action: DiscussionCommand['action'],
) {
  const { subject, ownerId, repositoryId } = scope
  const views = [repositoryKeys.discussions(subject, repositoryId)]
  if (number !== undefined) views.push(repositoryKeys.discussions(subject, repositoryId, number))
  // Conversion creates an Issue through the same source transaction as direct creation.
  const projections =
    action === 'create-issue'
      ? refreshIssue(cache, subject, ownerId, repositoryId, 'create')
      : refreshFamilies(cache, [
          repositoryKeys.insight(subject, ownerId, repositoryId, 'community'),
        ])
  await Promise.all([refreshFamilies(cache, views), projections])
}
