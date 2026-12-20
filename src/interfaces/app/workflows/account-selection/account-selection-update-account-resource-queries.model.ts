import { viewerQueries } from '../../query/query-policy.model.ts'
import type { QueryClient } from '@tanstack/react-query'
import {
  accountDirectoryScope,
  accountLookupOperations,
  accountManagementScope,
  resourceDirectoryScope,
} from '../../features/account/account-query-keys.model.ts'
import {
  invitationScope,
  membersScope,
  summaryInvitationScope,
} from '../../features/iam/iam-query-keys.model.ts'

/** Recheck cross-owner projections for this viewer. Keep management and roster reads owner-local. */
export function updateAccountResourceQueries(
  client: QueryClient,
  subject: string,
  ownerId: string,
  access: 'changed' | 'revoked',
) {
  const directory = accountDirectoryScope(subject)
  const scopes = [
    access === 'revoked' ? [...directory, ownerId] : directory,
    accountManagementScope(subject, ownerId),
    membersScope(subject, ownerId),
    invitationScope(subject),
    summaryInvitationScope(subject),
    resourceDirectoryScope(subject),
  ]
  const filters = viewerQueries(
    subject,
    (operation) => Object.values(accountLookupOperations).some((id) => id === operation),
    scopes,
  )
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
