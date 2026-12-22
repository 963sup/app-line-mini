import { projectLabel } from '../issue/issue-resource.http.server.ts'
import * as v from 'valibot'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { readLabelsForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { listLabelsContract } from '../../../../../contracts/repository-label-list-labels.contract.ts'
import { repositoryPaths } from '../../../../../contracts/repository-path.schema.ts'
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
    listLabelsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, (actor) =>
          readLabelsForActor(actor, {
            ...params,
            subject: actor.subject,
            milestone: input.milestone,
          }),
        ),
      )
      if (value.status !== 'ok') return value
      const root = new URL(repositoryPaths(route.owner, route.repo).url + '/labels', request.url)
        .href
      return v.parse(
        listLabelsContract.output,
        pageOf(
          value.labels.filter(
            (row) =>
              input.name === undefined || row.name.toLowerCase() === input.name.toLowerCase(),
          ),
          input,
        ).map((row) => projectLabel(root, row)),
      )
    },
    {},
    () => collectionQuery(request, params),
  )
}
