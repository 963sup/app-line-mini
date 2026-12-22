import { createFileRoute } from '@tanstack/react-router'
import { listIssueEvents } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/issues/events')({
  server: { handlers: { GET: listIssueEvents } },
})
