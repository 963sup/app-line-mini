import { createFileRoute } from '@tanstack/react-router'
import { listStatuses } from '../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/commits/$ref/statuses')({
  server: { handlers: { GET: listStatuses } },
})
