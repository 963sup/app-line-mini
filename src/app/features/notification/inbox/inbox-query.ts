import { queryOptions } from '@tanstack/react-query'
import type { InboxFilter } from '../../../../contexts/notification/contracts/client'
import { run as readInbox } from '../../../../routes/functions/notification/inbox/read-inbox.functions'
import { notificationScope } from '../query-keys'

export const inboxOptions = (subject: string, filter: InboxFilter) =>
  queryOptions({
    queryKey: [...notificationScope(subject), filter],
    queryFn: async ({ signal }) => {
      const result = await readInbox({ data: { subject, ...filter }, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
