import { createFileRoute } from '@tanstack/react-router'
import { readBranch } from '../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/version-control/version-control.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/branches/$branch')({
  server: { handlers: { GET: readBranch } },
})
