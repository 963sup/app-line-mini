import { lazy } from 'react'

export const LineGroupNotifications = lazy(async () => ({
  default: (await import('./group-binding/line-group-notifications')).LineGroupNotifications,
}))
