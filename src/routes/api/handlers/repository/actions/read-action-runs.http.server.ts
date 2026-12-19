/** @publicHttpRoute /api/repositories/$ownerId/$repositoryId/actions/runs/{-$runId} */
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { readRepositoryActionRuns } from '../../../../../bootstrap/operations/repository/index.server.ts'
import { readActionRunsContract } from '../../../../../contexts/collaboration/repository/contracts/operations/actions/read-action-runs.contract.ts'

export function readActionRuns({
  request,
  params,
}: {
  request: Request
  params: { ownerId: string; repositoryId: string; runId?: string }
}) {
  return contractJsonEndpoint(
    request,
    readActionRunsContract,
    (input) =>
      withPrincipal(request, input, ({ subject }, query) =>
        readRepositoryActionRuns(subject, query),
      ),
    {},
    () => {
      const query = Object.create(null) as Record<string, string>
      for (const [key, value] of new URL(request.url).searchParams) {
        if (!Object.hasOwn(query, key)) query[key] = value
      }
      return { resource: params, query }
    },
  )
}
