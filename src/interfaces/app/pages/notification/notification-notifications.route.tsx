import { lazy } from 'react'
import { isInboxCursor } from '../../../../contexts/communication/contracts/notification-client.api'
import type { NotificationFilters } from '../../features/notification/notification-inbox.entry'
import { createFileRoute } from '@tanstack/react-router'

const NotificationsPage = lazy(async () => ({
  default: (await import('./notification-notifications.page')).NotificationsPage,
}))

export const Route = createFileRoute('/_mini-app/notifications')({
  validateSearch: (raw): NotificationFilters => ({
    cursor: isInboxCursor(raw.cursor) ? raw.cursor : undefined,
    term:
      typeof raw.term === 'string' && raw.term.trim().length <= 128
        ? raw.term.trim() || undefined
        : undefined,
    sort: raw.sort === 'oldest' || raw.sort === 'newest' ? raw.sort : undefined,
    group: raw.group === 'date' || raw.group === 'repository' ? raw.group : undefined,
    panel:
      raw.panel === 'watching' ||
      raw.panel === 'subscriptions' ||
      raw.panel === 'settings' ||
      raw.panel === 'invitations'
        ? raw.panel
        : undefined,
    view: raw.view === 'saved' || raw.view === 'done' ? raw.view : undefined,
    unread:
      raw.view !== 'saved' && raw.view !== 'done' && (raw.unread === true || raw.unread === 'true')
        ? true
        : undefined,
    repository:
      typeof raw.repository === 'string' && raw.repository.length <= 512 && raw.repository
        ? raw.repository
        : undefined,
  }),
  component: RoutePage,
})

function RoutePage() {
  return <NotificationsPage />
}
