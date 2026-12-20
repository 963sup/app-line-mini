import { accountLookupOperations } from '../account-query-keys.model'
import { useQuery } from '@tanstack/react-query'
import { run } from '../../../../../contexts/governance/adapters/inbound/functions/iam/username/resolve-username.functions'

/** Never reuse a previous viewer’s target or a stale redirect on re-entry. */
export function useUsernameAddress(subject: string, username: string) {
  return useQuery({
    queryKey: [accountLookupOperations.username, subject, username],
    queryFn: ({ signal }) => run({ data: { subject, username }, signal }),
  })
}
