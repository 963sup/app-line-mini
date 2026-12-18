import { createFileRoute } from '@tanstack/react-router'
import { readCommit } from '../../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/commits/$ref')({
  server: { handlers: { GET: readCommit } },
})
