import { createFileRoute } from '@tanstack/react-router'
import { groupNotificationSettings } from '../../../../../contexts/communication/adapters/inbound/http/line/group-notifications/group-notifications.http.server'

export const Route = createFileRoute('/api/line/group-notifications')({
  server: { handlers: { POST: groupNotificationSettings } },
})
