import { createFileRoute } from '@tanstack/react-router'
import { mergeBranches } from '../../../../../../../contexts/collaboration/adapters/inbound/http/repository/repository/relations.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/merges')({
  server: { handlers: { POST: mergeBranches } },
})
