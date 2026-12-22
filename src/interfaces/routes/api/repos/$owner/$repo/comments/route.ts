import { createFileRoute } from '@tanstack/react-router'
import { listCommitComments } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/comments')({
  server: { handlers: { GET: listCommitComments } },
})
