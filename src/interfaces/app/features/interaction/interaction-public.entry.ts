import { lazy } from 'react'

export const LineGroupNotifications = lazy(async () => ({
  default: (await import('./group-binding/interaction-line-group-notifications.view'))
    .LineGroupNotifications,
}))
