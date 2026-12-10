import { createFileRoute } from '@tanstack/react-router'
import { readRunsRequest } from '../../../../../../handlers/repository/actions/repository-runs.http.server.ts'

export const Route = createFileRoute(
  '/api/repositories/$ownerId/$repositoryId/actions/runs/{-$runId}',
)({
  server: { handlers: { GET: ({ request, params }) => readRunsRequest(request, params) } },
})
