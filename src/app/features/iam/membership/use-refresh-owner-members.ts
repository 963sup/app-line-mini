import { refreshFamilies } from '../../../query/refresh'
import { useQueryClient } from '@tanstack/react-query'
import { membersScope } from '../query-keys'

/** Reread the affected owner's roster and team lists after an account update. */
export function useRefreshOwnerMembers() {
  const client = useQueryClient()
  return (subject: string, ownerId: string) =>
    refreshFamilies(client, [membersScope(subject, ownerId)])
}
