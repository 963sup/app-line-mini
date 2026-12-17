import { createFileRoute } from '@tanstack/react-router'
import { read_branch } from '../../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/branches/$branch')({
  server: { handlers: { GET: read_branch } },
})
