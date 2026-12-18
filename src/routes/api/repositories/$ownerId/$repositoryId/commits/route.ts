import { createFileRoute } from '@tanstack/react-router'
import { listCommits } from '../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/commits')({
  server: { handlers: { GET: listCommits } },
})
