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
) {
  const scope = [subject, ownerId, repositoryId] as const
  const keys: Array<QueryKey> = [repositoryKeys.issues(...scope)]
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
  await Promise.all(
    keys.map(async (queryKey) => {
      await client.cancelQueries({ queryKey })
      await client.invalidateQueries({ queryKey })
    }),
  )
}
