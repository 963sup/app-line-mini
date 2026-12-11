import { lazy } from 'react'
export const NotificationCenter = lazy(async () => ({
  default: (await import('./inbox/notification-center')).NotificationCenter,
}))

export { notificationScope } from './query-keys'

export const RepositoryWatch = lazy(async () => ({
  default: (await import('./subscription/repository-watch')).RepositoryWatch,
}))

export { useWatchedRepositories } from './inbox/inbox-query'
export { UnreadSummary } from './inbox/unread-summary'

export { useRepositoryWatch } from './subscription/repository-watch-options'
