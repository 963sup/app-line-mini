import { createFileRoute } from '@tanstack/react-router'
import {
  createPersonalRepository,
  listPersonalRepositories,
} from '../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/repositories.http.server.ts'

export const Route = createFileRoute('/api/user/repos')({
  server: { handlers: { GET: listPersonalRepositories, POST: createPersonalRepository } },
})
