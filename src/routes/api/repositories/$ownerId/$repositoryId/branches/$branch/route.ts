import { createFileRoute } from '@tanstack/react-router'
import { readBranch } from '../../../../../handlers/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/branches/$branch')({
  server: { handlers: { GET: readBranch } },
})
