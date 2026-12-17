import { createFileRoute } from '@tanstack/react-router'
import { read_pull } from '../../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/pulls/$pullNumber')({
  server: { handlers: { GET: read_pull } },
})
