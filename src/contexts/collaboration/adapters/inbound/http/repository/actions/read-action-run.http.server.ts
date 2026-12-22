import { runProjection } from '../../../../../contracts/repository-action-run.schema.ts'
import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
/** @publicHttpRoute /api/repos/$owner/$repo/actions/runs/$run_id */
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { readRepositoryActionRuns } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { readActionRunContract } from '../../../../../contracts/repository-actions-read-action-run.contract.ts'

export async function readActionRun({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { run_id: string }
}) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    runId: route.run_id,
  })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    readActionRunContract,
    (input) =>
      httpResult(
        withPrincipal(request, input, async ({ subject }, query) => {
          const result = await readRepositoryActionRuns(subject, query)
          if (result.status !== 'ok') return result
          return {
            status: 'ok' as const,
            ...result.runs[0],
            ...runProjection(route, result.runs[0]),
          }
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
