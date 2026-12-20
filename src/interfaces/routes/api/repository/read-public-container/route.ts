import { createFileRoute } from '@tanstack/react-router'
import { GET } from '../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/read-public-container.http.server.ts'

export const Route = createFileRoute('/api/repository/read-public-container')({
  server: { handlers: { GET } },
})
