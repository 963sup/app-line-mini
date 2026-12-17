import { accountLookupOperations } from '../query-keys'
import { useQuery } from '@tanstack/react-query'
import { run } from '../../../../routes/functions/account/username/resolve-username.functions'

/** Never reuse a previous viewer’s target or a stale redirect on re-entry. */
export function useUsernameAddress(subject: string, username: string) {
  return useQuery({
    queryKey: [accountLookupOperations.username, subject, username],
    queryFn: ({ signal }) => run({ data: { subject, username }, signal }),
  })
}
