import * as v from 'valibot'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { readMilestonesForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { listMilestonesContract } from '../../../../../contracts/repository-milestone-list-milestones.contract.ts'
import { projectMilestone } from '../issue/issue-resource.http.server.ts'
import { publicUsernamesForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import { collectionQuery, pageOf } from '../repository/collection-query.http.server.ts'

export async function GET({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    listMilestonesContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, (actor) =>
          readMilestonesForActor(actor, { ...params, subject: actor.subject }),
        ),
      )
      if (value.status !== 'ok') return value
      const completion = (row: { closedIssues: number; openIssues: number }) =>
        row.closedIssues / Math.max(1, row.closedIssues + row.openIssues)
      const page = pageOf(
        value.milestones
          .filter(
            (row) =>
              (input.number === undefined || row.number === input.number) &&
              (input.state === 'all' || input.state === row.state),
          )
          .sort((a, b) => {
            const byDate =
              a.dueOn === b.dueOn
                ? 0
                : a.dueOn === null
                  ? 1
                  : b.dueOn === null
                    ? -1
                    : a.dueOn.localeCompare(b.dueOn)
            return (
              (input.direction === 'asc' ? 1 : -1) *
              ((input.sort === 'completeness' ? completion(a) - completion(b) : byDate) ||
                a.number - b.number)
            )
          }),
        input,
      )
      const names = page.length
        ? await withPrincipal(request, {}, (actor) =>
            publicUsernamesForActor(
              actor,
              page.map((row) => row.createdBy),
            ),
          )
        : new Map<string, string>()
      return v.parse(
        listMilestonesContract.output,
        page.map((row) =>
          projectMilestone(
            request,
            route,
            row,
            names instanceof Map ? names : new Map<string, string>(),
          ),
        ),
      )
    },
    {},
    () => collectionQuery(request, params),
  )
}
