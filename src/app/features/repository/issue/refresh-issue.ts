import { refreshFamilies, refreshSources } from '../sync.ts'
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import type { ManageIssueCommand } from '../../../../contexts/repository/contracts/client.ts'
import { repositoryKeys } from '../query-keys.ts'

/** Recheck affected reads after settlement, including writes whose response was lost.
 * Cancel unfinished first reads so a pre-command snapshot cannot become the refreshed result.
 */
export async function refreshIssue(
  client: QueryClient,
  subject: string,
  ownerId: string,
  repositoryId: string,
  action: ManageIssueCommand<{ issueNumber: number }>['action'],
  issueNumber?: number,
) {
  const scope = [subject, ownerId, repositoryId] as const
  const issues = repositoryKeys.issues(...scope)
  const keys: Array<QueryKey> =
    issueNumber === undefined
      ? [[...issues, null]]
      : [
          [...issues, null],
          [...issues, issueNumber],
        ]
  if (action === 'create' || action === 'close') {
    keys.push(repositoryKeys.pulse(...scope), repositoryKeys.insight(...scope, 'community'))
  }
  if (action === 'create') {
    keys.push(
      repositoryKeys.contributors(...scope),
      repositoryKeys.contributions({ subject, profileId: subject }),
    )
  }
  if (action === 'close' || action === 'reopen' || action === 'edit')
    keys.push(repositoryKeys.insight(...scope, 'dependency'))
  await refreshFamilies(client, keys)
}

/** Relations may affect both endpoints, but never every repository of this user. */
export function refreshIssueViews(client: QueryClient, subject: string, ids: Array<string>) {
  const queries = client.getQueryCache().findAll({
    queryKey: repositoryKeys.issueActor(subject),
    predicate: (q) => ids.includes(String(q.queryKey[3])),
  })
  return refreshSources(
    client,
    queries.map((q) => q.queryKey),
  )
}
