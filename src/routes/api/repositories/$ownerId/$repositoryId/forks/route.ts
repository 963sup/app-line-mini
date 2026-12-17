import { createFileRoute } from '@tanstack/react-router'
import { list_forks } from '../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/forks')({
  server: { handlers: { GET: list_forks } },
})
