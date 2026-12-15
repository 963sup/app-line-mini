import { createFileRoute } from '@tanstack/react-router'
import { groupNotificationSettings } from '../../handlers/content/group-notifications.http.server'

export const Route = createFileRoute('/api/line/group-notifications')({
  server: { handlers: { POST: groupNotificationSettings } },
})
