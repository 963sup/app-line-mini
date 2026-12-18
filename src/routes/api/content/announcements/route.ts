import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/repository/announcement/announcement.http.server.ts'

export const Route = createFileRoute('/api/content/announcements')({
  server: { handlers: { POST } },
})
