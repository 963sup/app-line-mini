import { createFileRoute } from '@tanstack/react-router'
import { listTeams } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/teams')({
  server: { handlers: { GET: listTeams } },
})
