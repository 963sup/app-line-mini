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

export const SourceReminderDisclosure = lazy(async () => ({
  default: (await import('./subscription/source-reminder')).SourceReminderDisclosure,
}))
export const SourceReminderList = lazy(async () => ({
  default: (await import('./subscription/source-reminder')).SourceReminderList,
}))
