/** @publicHttpRoute /api/repositories/$ownerId/$repositoryId/actions/runs/{-$runId} */
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { readRepositoryActionRuns } from '../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { readActionRunsContract } from '../../../../../contexts/collaboration/contracts/repository-actions-read-action-runs.contract.ts'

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
