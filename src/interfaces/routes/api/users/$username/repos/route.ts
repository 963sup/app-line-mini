import { createFileRoute } from '@tanstack/react-router'
import { listUserRepositories } from '../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/repositories.http.server.ts'

export const Route = createFileRoute('/api/users/$username/repos')({
  server: { handlers: { GET: listUserRepositories } },
})
