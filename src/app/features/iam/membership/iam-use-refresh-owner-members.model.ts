import { refreshFamilies } from '../../../query/query-refresh.model'
import { useQueryClient } from '@tanstack/react-query'
import { membersScope } from '../iam-query-keys.model'

/** Reread the affected owner's roster and team lists after an account update. */
export function useRefreshOwnerMembers() {
  const client = useQueryClient()
  return (subject: string, ownerId: string) =>
    refreshFamilies(client, [membersScope(subject, ownerId)])
}
