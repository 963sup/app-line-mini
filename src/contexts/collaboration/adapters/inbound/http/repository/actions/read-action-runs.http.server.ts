import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
/** @publicHttpRoute /api/repos/$owner/$repo/actions/runs/{-$run_id} */
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { contractJsonEndpoint } from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { readRepositoryActionRuns } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { readActionRunsContract } from '../../../../../contracts/repository-actions-read-action-runs.contract.ts'

export async function readActionRuns({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { run_id?: string }
}) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    runId: route.run_id,
  })
  if (params instanceof Response) return params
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
