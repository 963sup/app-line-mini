import { createFileRoute } from '@tanstack/react-router'
import { POST } from '../../../../../contexts/collaboration/adapters/inbound/http/repository/access/manage-access.http.server.ts'

export const Route = createFileRoute('/api/repository/manage-access')({
  server: { handlers: { POST } },
})
