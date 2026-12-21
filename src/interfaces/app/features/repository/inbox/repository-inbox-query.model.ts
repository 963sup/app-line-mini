import { queryOptions } from '@tanstack/react-query'
import type { InboxFilter } from '../../../../../contexts/communication/contracts/notification-client.api'
import { run as readInbox } from '../../../../../contexts/communication/adapters/inbound/functions/repository/inbox/read-inbox.functions'
import { inboxQueryIdentity } from '../../../../../contexts/communication/contracts/notification-read-inbox-input.schema.ts'
import { notificationScope } from '../repository-query-keys.model.ts'

export type InboxGroup = 'date' | 'repository'
export type NotificationPanel = 'settings' | 'watching' | 'subscriptions' | 'invitations'
export type NotificationFilters = Pick<InboxFilter, 'cursor' | 'term' | 'sort'> & {
  view?: 'saved' | 'done'
  unread?: true
  repository?: string
  group?: InboxGroup
  panel?: NotificationPanel
}

export function inboxOptions(subject: string, filter: InboxFilter) {
  // The key uses semantic identity. Keep the original wire input, since Unicode
  // case folding can exceed the validated search length.
  const request = { ...filter, cursor: filter.cursor && { ...filter.cursor } }
  return queryOptions({
    queryKey: [...notificationScope(subject), inboxQueryIdentity(subject, request)] as const,
    queryFn: async ({ signal }) => {
      const result = await readInbox({ data: { ...request, subject }, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
}
