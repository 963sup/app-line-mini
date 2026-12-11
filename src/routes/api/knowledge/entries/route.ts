import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../handlers/knowledge/knowledge-entry.http.server.ts'

export const Route = createFileRoute('/api/knowledge/entries')({
  server: { handlers: { POST } },
})
