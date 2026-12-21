import { queryOptions, useQueryClient } from '@tanstack/react-query'
import type { QueryFilters } from '@tanstack/react-query'
import type {
  InboxFilter,
  NoticeState,
  WatchPolicy,
} from '../../../../contexts/communication/contracts/notification-client.api'
import { run as readInbox } from '../../../../contexts/communication/adapters/inbound/functions/repository/inbox/read-inbox.functions'
import { inboxQueryIdentity } from '../../../../contexts/communication/contracts/notification-read-inbox-input.schema.ts'
import { scopedOperations } from '../../query/query-policy.model'
import { useRepositoryScope } from '../../query/query-repository-scope.model'
import { refreshFamilies, refreshMatching } from '../../query/query-refresh.model'
import { run as changeState } from '../../../../contexts/communication/adapters/inbound/functions/repository/inbox/set-notice-state.functions'
import { run as setSubscription } from '../../../../contexts/communication/adapters/inbound/functions/repository/subscription/set-subscription.functions'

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

export const notificationScope = (subject: string) => ['notification.inbox', subject] as const
type WatchScope = { subject: string; repositoryId: string }
export const repositoryWatchKey = (scope: WatchScope) =>
  ['notification.repository-subscription', scope] as const

/** Watch changes affect future delivery policy, not existing resource threads.
 * An uncertain settlement still rechecks the viewer's notification eligibility. */
export const watchViews = (scope: WatchScope, uncertain = false) =>
  [
    uncertain
      ? notificationScope(scope.subject)
      : [...notificationScope(scope.subject), { overview: 'watching' }],
    repositoryWatchKey(scope),
  ] as const

/** All detail views expose Thread flags. Only membership-changing flags alter
 * the corresponding exact count. With no confirmed field, recheck all views. */
export function noticeViews(subject: string, field?: NoticeState['field']): QueryFilters {
  return {
    queryKey: notificationScope(subject),
    predicate: ({ queryKey }) => {
      if (field === undefined) return true
      const request = queryKey[2] as InboxFilter | undefined
      if (!request?.overview) return true
      return (
        (request.overview === 'repositories' && field === 'done') ||
        (request.overview === 'subscriptions' && field === 'subscribed')
      )
    },
  }
}

// A repository header can observe Watch with its generation; global inbox reads
// remain viewer-scoped. Use the existing observer policy without Repository's commands.
const { useView, useCommand } = scopedOperations<
  'notifications' | 'watch',
  'notifications.manage' | 'notifications.update' | 'notifications.bulk' | 'watch.change'
>(useRepositoryScope)
export { useView as useNotificationView }

export function useNoticeChange(
  subject: string,
  name: 'notifications.update' | 'notifications.bulk',
  afterChange: () => void,
) {
  const client = useQueryClient()
  return useCommand(name, {
    mutationFn: async (intent: NoticeState) => {
      const result = await changeState({ data: { ...intent, subject } })
      if (result.status !== 'ok') throw result
    },
    onSettled: async (_data, error, intent) => {
      afterChange()
      await refreshMatching(client, noticeViews(subject, error === null ? intent.field : undefined))
    },
  })
}

export function useWatchChange(
  subject: string,
  name: 'notifications.manage' | 'watch.change',
  refreshContributors: (repositoryId: string) => Promise<void>,
) {
  const client = useQueryClient()
  return useCommand(name, {
    mutationFn: async (intent: { repositoryId: string; policy: WatchPolicy }) => {
      const result = await setSubscription({ data: { subject, ...intent } })
      if (result.status !== 'ok') throw result
      return result
    },
    onSettled: (_data, error, { repositoryId }) =>
      Promise.all([
        refreshFamilies(client, watchViews({ subject, repositoryId }, error !== null)),
        refreshContributors(repositoryId),
      ]),
  })
}
