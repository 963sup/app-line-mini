import { createFileRoute } from '@tanstack/react-router'
import { GET } from '../../../../../contexts/collaboration/adapters/inbound/http/project/project/read-public-container.http.server.ts'

export const Route = createFileRoute('/api/project/read-public-container')({
  server: { handlers: { GET } },
})
