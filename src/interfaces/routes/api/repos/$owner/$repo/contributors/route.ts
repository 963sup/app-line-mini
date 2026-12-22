import { createFileRoute } from '@tanstack/react-router'
import { listContributors } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/contribution/community.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/contributors')({
  server: { handlers: { GET: listContributors } },
})
