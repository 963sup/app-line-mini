import { createFileRoute } from '@tanstack/react-router'
import { read_content } from '../../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/contents/$resourceId',
)({ server: { handlers: { GET: read_content } } })
