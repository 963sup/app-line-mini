import { createFileRoute } from '@tanstack/react-router'
import { createStatus } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/statuses/$sha')({
  server: { handlers: { POST: createStatus } },
})
