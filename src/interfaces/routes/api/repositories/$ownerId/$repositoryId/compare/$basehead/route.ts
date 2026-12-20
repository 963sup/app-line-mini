import { createFileRoute } from '@tanstack/react-router'
import { compareCommits } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/compare/$basehead')({
  server: { handlers: { GET: compareCommits } },
})
