import { runDetails } from './action-run-relations.http.server.ts'
import { runProjection } from '../../../../../contracts/repository-action-run.schema.ts'
import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
/** @publicHttpRoute /api/repos/$owner/$repo/actions/runs/$run_id */
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { deleteActionRunContract } from '../../../../../contracts/repository-actions-delete-action-run.contract.ts'
import {
  deleteActionRunForActor,
  readRepositoryActionRuns,
} from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { readActionRunContract } from '../../../../../contracts/repository-actions-read-action-run.contract.ts'

/** Delete a terminal execution by its path-bound ID. */
export async function deleteActionRun({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { run_id: string }
}) {
  const scope = await resolveRepositoryRoute(request, { owner: route.owner, repo: route.repo })
  if (scope instanceof Response) return scope
  return contractJsonEndpoint(
    request,
    deleteActionRunContract,
    (input) =>
      httpResult(
        withPrincipal(request, input, (actor) =>
          deleteActionRunForActor(actor, scope, input.run_id),
        ),
      ),
    { limit: 422 },
    (body) => {
      if (
        new URL(request.url).search ||
        !body ||
        typeof body !== 'object' ||
        Array.isArray(body) ||
        Object.keys(body).length
      )
        throw Error('Unexpected deletion parameters')
      return { run_id: route.run_id }
    },
  )
}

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
          const detail = await runDetails({ subject }, query, request, route)
          if (!detail) return { status: 'not-found' as const }
          return {
            status: 'ok' as const,
            ...result.runs[0],
            ...runProjection(route, result.runs[0]),
            ...detail(result.runs[0].trigger.commitId),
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
