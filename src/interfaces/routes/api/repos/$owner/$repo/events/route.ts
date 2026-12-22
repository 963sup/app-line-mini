import { createFileRoute } from '@tanstack/react-router'
import { listEvents } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/events')({
  server: { handlers: { GET: listEvents } },
})
