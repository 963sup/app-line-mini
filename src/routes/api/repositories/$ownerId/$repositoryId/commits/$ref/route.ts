import { createFileRoute } from '@tanstack/react-router'
import { read_commit } from '../../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/commits/$ref')({
  server: { handlers: { GET: read_commit } },
})
