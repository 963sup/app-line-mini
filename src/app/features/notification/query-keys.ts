import type { InboxFilter } from '../../../contexts/notification/contracts/client'

export const notificationScope = (subject: string) => ['notification.inbox', subject] as const
export const inboxKey = (subject: string, filter: InboxFilter) =>
  [
    ...notificationScope(subject),
    {
      ...filter,
      view: filter.view ?? 'inbox',
      sort: filter.sort ?? 'newest',
      unread: filter.unread || undefined,
    },
  ] as const
export const repositoryWatchKey = (scope: { subject: string; repositoryId: string }) =>
  ['notification.repository-subscription', scope] as const
