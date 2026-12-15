import { useQueryClient } from '@tanstack/react-query'
import { membersScope } from '@/app/features/iam/query-keys.ts'

export function useRefreshOwnerMembers() {
  const client = useQueryClient()
  return (subject: string, ownerId: string) =>
    client.invalidateQueries({ queryKey: membersScope(subject, ownerId) })
}
