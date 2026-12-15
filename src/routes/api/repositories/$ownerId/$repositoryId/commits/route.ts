import { createFileRoute } from '@tanstack/react-router'
import { list_commits } from '../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/commits')({
  server: { handlers: { GET: list_commits } },
})
