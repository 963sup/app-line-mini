import { createFileRoute } from '@tanstack/react-router'
import { listAssignees } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/assignees')({
  server: { handlers: { GET: listAssignees } },
})
