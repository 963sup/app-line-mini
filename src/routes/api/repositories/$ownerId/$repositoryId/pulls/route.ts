import { createFileRoute } from '@tanstack/react-router'
import { listPulls } from '../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/pulls')({
  server: { handlers: { GET: listPulls } },
})
