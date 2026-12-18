import { createFileRoute } from '@tanstack/react-router'
import { readActionRuns } from '../../../../../../handlers/repository/actions/read-action-runs.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/actions/runs/{-$runId}',
)({
  server: { handlers: { GET: readActionRuns } },
})
