import { createFileRoute } from '@tanstack/react-router'
import { readContent } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/contents/$resourceId',
)({ server: { handlers: { GET: readContent } } })
