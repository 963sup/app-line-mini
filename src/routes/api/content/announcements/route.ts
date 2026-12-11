import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/content/announcement.http.server.ts'

export const Route = createFileRoute('/api/content/announcements')({
  server: { handlers: { POST } },
})
