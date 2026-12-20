import { refreshFamilies, refreshMatching } from '../../../query/query-refresh.model.ts'
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import type {
  IssueRelation,
  ManageIssueCommand,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { issueViewFilter, repositoryKeys } from '../repository-query-keys.model.ts'

/** Recheck affected reads after settlement, including writes whose response was lost.
 * Cancel unfinished first reads so a pre-command snapshot cannot become the refreshed result.
 */
export async function refreshIssue(
  client: QueryClient,
  subject: string,
  ownerId: string,
  repositoryId: string,
  action: ManageIssueCommand['action'],
  issueNumber?: number,
) {
  const scope = [subject, ownerId, repositoryId] as const
  const keys: Array<QueryKey> = [repositoryKeys.issueView(...scope)]
  if (issueNumber !== undefined) keys.push(repositoryKeys.issueView(...scope, issueNumber))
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
export function refreshIssueViews(
  client: QueryClient,
  subject: string,
  ids: ReadonlyArray<string>,
) {
  return refreshMatching(client, issueViewFilter(subject, ids))
}

/** Both ends of a blocks edge contribute to Dependency Insights.
 * Sub-issue edges and ordinary Issue metadata writes do not change that projection. */
export async function refreshIssueRelations(
  client: QueryClient,
  subject: string,
  ids: ReadonlyArray<string>,
  kind: IssueRelation['kind'],
) {
  const issues = refreshIssueViews(client, subject, ids)
  if (kind === 'blocks') {
    await Promise.all([
      issues,
      refreshMatching(client, {
        queryKey: repositoryKeys.insightScope(subject),
        predicate: ({ queryKey: [, , , repositoryId, section] }) =>
          typeof repositoryId === 'string' &&
          ids.includes(repositoryId) &&
          section === 'dependency',
      }),
    ])
  } else await issues
}
