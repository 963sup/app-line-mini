import { createFileRoute } from '@tanstack/react-router'
import {
  createFork,
  listForks,
} from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/forks')({
  server: { handlers: { GET: listForks, POST: createFork } },
})
