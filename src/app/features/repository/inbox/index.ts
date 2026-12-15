import { lazy } from 'react'

export const NotificationCenter = lazy(async () => ({
  default: (await import('./notification-center')).NotificationCenter,
}))

export { UnreadSummary } from './unread-summary'
