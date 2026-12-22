import { createFileRoute } from '@tanstack/react-router'
import { listStargazers } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/contribution/community.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/stargazers')({
  server: { handlers: { GET: listStargazers } },
})
