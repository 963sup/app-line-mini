import { createFileRoute } from '@tanstack/react-router'
import {
  createCommitComment,
  listRevisionComments,
} from '../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/commits/$commit_sha/comments')({
  server: { handlers: { GET: listRevisionComments, POST: createCommitComment } },
})
