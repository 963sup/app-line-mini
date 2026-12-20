import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/operations/adapters/inbound/http/resource/information/knowledge-entry/knowledge-entry.http.server.ts'

export const Route = createFileRoute('/api/knowledge/entries')({
  server: { handlers: { POST } },
})
