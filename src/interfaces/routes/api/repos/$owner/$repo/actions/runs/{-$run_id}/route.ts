import { createFileRoute } from '@tanstack/react-router'
import { readActionRuns } from '../../../../../../../../../contexts/collaboration/adapters/inbound/http/repository/actions/read-action-runs.http.server.ts'

export const Route = createFileRoute('/api/repos/$owner/$repo/actions/runs/{-$run_id}')({
  server: { handlers: { GET: readActionRuns } },
})
