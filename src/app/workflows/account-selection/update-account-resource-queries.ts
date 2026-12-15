import { retryDeniedSources } from '../../features/repository/live/index.ts'
import type { QueryClient, QueryFilters } from '@tanstack/react-query'
import {
  accountDirectoryScope,
  accountManagementScope,
  resourceDirectoryScope,
} from '../../features/account/query-keys.ts'
import { invitationScope, membersScope } from '../../features/iam/query-keys.ts'
import { pointsScope } from '../../features/points/query-keys.ts'

/** Recheck cross-owner projections for this viewer. Keep management and roster reads owner-local. */
export function updateAccountResourceQueries(
  client: QueryClient,
  subject: string,
  ownerId: string,
  access: 'changed' | 'revoked',
) {
  retryDeniedSources(client, subject)
  const directory = accountDirectoryScope(subject)
  const scopes = [
    access === 'revoked' ? [...directory, ownerId] : directory,
    accountManagementScope(subject, ownerId),
    membersScope(subject, ownerId),
    invitationScope(subject),
    ['repository-summary-invitation', subject],
    pointsScope(subject),
    resourceDirectoryScope(subject),
    ['finance', 'user-expense-claims', subject],
    ['content', 'announcement-inbox', subject],
  ]
  const filters = {
    predicate: ({ queryKey }) => {
      if (scopes.some((prefix) => prefix.every((part, i) => queryKey[i] === part))) return true
      const [operation, actor] = queryKey
      if (typeof operation !== 'string') return false
      const viewer =
        typeof actor === 'object' && actor && 'subject' in actor ? actor.subject : actor
      return (
        viewer === subject &&
        (/^(repository|project|finance|content|conversation|interaction|notification)\./.test(
          operation,
        ) ||
          operation === 'account.slug.resolve' ||
          operation === 'account.username.resolve' ||
          operation === 'account.public-profile')
      )
    },
  } satisfies QueryFilters
  // Disabled observers are inactive too. Removing their query strands the last result in the UI.
  if (access === 'revoked') void client.resetQueries(filters)
  else {
    client.removeQueries({
      predicate: (query) => !query.getObserversCount() && filters.predicate(query),
    })
    // Invalidation alone reuses an unfinished first read that predates the access signal.
    void client.cancelQueries(filters)
    void client.invalidateQueries(filters)
  }
}
