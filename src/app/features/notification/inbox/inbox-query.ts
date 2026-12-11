import { queryOptions, useQuery } from '@tanstack/react-query'
import type { InboxFilter } from '../../../../contexts/notification/contracts/client'
import { run as readInbox } from '../../../../routes/functions/notification/inbox/read-inbox.functions'
import { inboxKey } from '../query-keys'

export const inboxOptions = (subject: string, filter: InboxFilter) =>
  queryOptions({
    queryKey: inboxKey(subject, filter),
    queryFn: async ({ signal, queryKey: [, , request] }) => {
      const result = await readInbox({ data: { subject, ...request }, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })

export function useWatchedRepositories(subject: string) {
  return useQuery(inboxOptions(subject, { overview: 'watching' }))
}
