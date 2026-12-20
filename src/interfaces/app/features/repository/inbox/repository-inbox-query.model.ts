import { useRepository } from '../repository-use-repository.model'
import { queryOptions } from '@tanstack/react-query'
import type { InboxFilter } from '../../../../../contexts/collaboration/contracts/repository-client.api'
import { run as readInbox } from '../../../../../contexts/communication/adapters/inbound/functions/repository/inbox/read-inbox.functions'
import { inboxKey } from './repository-inbox-query-key.model.ts'

export function inboxOptions(subject: string, filter: InboxFilter) {
  // The key uses semantic identity. Keep the original wire input, since Unicode
  // case folding can exceed the validated search length.
  const request = { ...filter, cursor: filter.cursor && { ...filter.cursor } }
  return queryOptions({
    queryKey: inboxKey(subject, request),
    queryFn: async ({ signal }) => {
      const result = await readInbox({ data: { ...request, subject }, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
}

export function useWatchedRepositories(subject: string) {
  return useRepository().useView('notifications', inboxOptions(subject, { overview: 'watching' }))
}
