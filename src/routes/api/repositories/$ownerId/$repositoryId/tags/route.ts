import { createFileRoute } from '@tanstack/react-router'
import { list_tags } from '../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/tags')({
  server: { handlers: { GET: list_tags } },
})
