import { createFileRoute } from '@tanstack/react-router'
import { GET } from '../../../../../contexts/platform/adapters/inbound/http/maintenance.http.server.ts'

export const Route = createFileRoute('/api/internal/repository-event-retries')({
  server: { handlers: { GET } },
})
