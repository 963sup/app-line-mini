import { lazy } from 'react'

export const NotificationCenter = lazy(async () => ({
  default: (await import('./notification-center.view')).NotificationCenter,
}))

export { UnreadSummary } from './notification-unread-summary.view'
export type { NotificationFilters } from './notification-inbox-query.model'
