import { resolveUsernameForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { runDetails } from './action-run-relations.http.server.ts'
import { runProjection } from '../../../../../contracts/repository-action-run.schema.ts'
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
        withPrincipal(request, input, async (principal, query) => {
          const { subject } = principal
          const username = 'actor' in query ? query.actor : undefined
          const user = username
            ? await resolveUsernameForActor(principal, { subject, username })
            : undefined
          const actorId = !username
            ? undefined
            : user?.status === 'current' && user.target.kind === 'User'
              ? user.target.id
              : null
          const result = await readRepositoryActionRuns(subject, { ...query, actorId })
          if (result.status !== 'ok') return result
          const detail = await runDetails(principal, query, request, route)
          if (!detail) return { status: 'not-found' as const }
          return {
            status: 'ok' as const,
            total_count: result.total,
            workflow_runs: result.runs.map((run) => ({
              ...run,
              ...runProjection(route, run),
              ...detail(run.trigger.commitId),
              status: run.attempts.at(-1)!.status,
            })),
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
