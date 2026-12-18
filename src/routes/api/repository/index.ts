import { createFileRoute } from '@tanstack/react-router'
import { GET, POST } from '../handlers/repository/repository/repositories.http.server.ts'

export const Route = createFileRoute('/api/repository/')({
  server: { handlers: { GET, POST } },
})
