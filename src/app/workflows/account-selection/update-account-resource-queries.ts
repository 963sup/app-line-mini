import type { QueryClient, QueryFilters } from '@tanstack/react-query'
import { accountManagementScope } from '../../features/account/query-keys.ts'
import { contractKeys } from '../../features/contract/query-keys.ts'
import { exploreScope } from '../../features/explore/query-keys.ts'
import { invitationScope, membersScope } from '../../features/iam/query-keys.ts'
import { pointsScope } from '../../features/points/query-keys.ts'
import { notificationScope } from '../../features/notification/query-keys.ts'

export function updateAccountResourceQueries(
  client: QueryClient,
  subject: string,
  ownerId: string,
  access: 'changed' | 'revoked',
) {
  const [contractPrefix] = contractKeys.actor(subject)
  // Repository detail and profile projections can span several owners.
  const filters: QueryFilters = {
    predicate: ({ queryKey: [operation, actor] }) =>
      typeof operation === 'string' &&
      (operation === contractPrefix ||
        /^(repository|project)\./.test(operation) ||
        operation === 'notification.repository-subscription') &&
      (actor === subject ||
        (typeof actor === 'object' &&
          actor !== null &&
          'subject' in actor &&
          actor.subject === subject)),
  }
  client.removeQueries({ ...filters, type: 'inactive' })
  if (access === 'revoked') void client.resetQueries(filters)
  else void client.invalidateQueries(filters)
  const scopes = [
    accountManagementScope(subject, ownerId),
    membersScope(subject, ownerId),
    invitationScope(subject),
    notificationScope(subject),
    pointsScope(subject),
    exploreScope(subject),
  ]
  for (const queryKey of scopes) {
    if (access === 'revoked') void client.resetQueries({ queryKey })
    else void client.invalidateQueries({ queryKey })
  }
}
