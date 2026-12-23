import { createFileRoute } from '@tanstack/react-router'
import {
  listNotifications,
  markNotificationsRead,
} from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/notifications')({
  server: { handlers: { GET: listNotifications, PUT: markNotificationsRead } },
})
