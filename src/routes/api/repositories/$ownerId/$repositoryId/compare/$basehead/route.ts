import { createFileRoute } from '@tanstack/react-router'
import { compareCommits } from '../../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/compare/$basehead')({
  server: { handlers: { GET: compareCommits } },
})
