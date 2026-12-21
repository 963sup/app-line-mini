import { lazy } from 'react'

export const NotificationCenter = lazy(async () => ({
  default: (await import('./repository-notification-center.view')).NotificationCenter,
}))

export { UnreadSummary } from './repository-unread-summary.view'
export type { NotificationFilters } from './repository-inbox-query.model'
