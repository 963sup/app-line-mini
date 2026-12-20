import { createFileRoute } from '@tanstack/react-router'
import { readPull } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/pulls/$pullNumber')({
  server: { handlers: { GET: readPull } },
})
