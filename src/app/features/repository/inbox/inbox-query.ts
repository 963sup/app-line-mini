import { useRepository } from '../use-repository'
import { queryOptions } from '@tanstack/react-query'
import type { InboxFilter } from '../../../../contexts/repository/contracts/client'
import { run as readInbox } from '../../../../routes/functions/repository/inbox/read-inbox.functions'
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
  return useRepository().useView('notifications', inboxOptions(subject, { overview: 'watching' }))
}
