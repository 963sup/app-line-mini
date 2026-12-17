import { createFileRoute } from '@tanstack/react-router'
import { list_branches } from '../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/branches')({
  server: { handlers: { GET: list_branches } },
})
