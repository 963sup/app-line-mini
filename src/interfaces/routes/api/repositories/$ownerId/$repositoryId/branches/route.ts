import { createFileRoute } from '@tanstack/react-router'
import { listBranches } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repositories/$ownerId/$repositoryId/branches')({
  server: { handlers: { GET: listBranches } },
})
