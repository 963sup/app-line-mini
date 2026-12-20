import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/manage-repository.http.server.ts'

export const Route = createFileRoute('/api/repository/manage')({
  server: { handlers: { POST } },
})
