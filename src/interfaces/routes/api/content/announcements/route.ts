import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/collaboration/adapters/inbound/http/repository/announcement/announcement.http.server.ts'

export const Route = createFileRoute('/api/content/announcements')({
  server: { handlers: { POST } },
})
