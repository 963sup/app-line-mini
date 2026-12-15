import { useQuery } from '@tanstack/react-query'
import { run } from '../../../../routes/functions/account/username/resolve-username.functions'

/** Never reuse a previous viewer’s target or a stale redirect on re-entry. */
export function useUsernameAddress(subject: string, username: string) {
  return useQuery({
    queryKey: ['account.username.resolve', subject, username],
    queryFn: ({ signal }) => run({ data: { subject, username }, signal }),
    gcTime: 0,
    retry: false,
  })
}
