import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
/** @publicHttpRoute /api/repos/$owner/$repo/actions/runs/ */
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { readRepositoryActionRuns } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { readActionRunsContract } from '../../../../../contracts/repository-actions-read-action-runs.contract.ts'

export async function readActionRuns({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
  })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    readActionRunsContract,
    (input) =>
      httpResult(
        withPrincipal(request, input, async ({ subject }, query) => {
          const result = await readRepositoryActionRuns(subject, query)
          if (result.status !== 'ok') return result
          return { status: 'ok' as const, total_count: result.total, workflow_runs: result.runs }
        }),
      ),
    {},
    () => {
      const query = new URL(request.url).searchParams
      if (query.has('resource') || new Set(query.keys()).size !== query.size) return null
      return { ...Object.fromEntries(query), resource: params }
    },
  )
}
