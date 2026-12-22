import { projectLabel } from '../issue/issue-resource.http.server.ts'
import { repositoryPaths } from '../../../../../contracts/repository-path.schema.ts'
import {
  createLabelContract,
  labelFields,
} from '../../../../../contracts/repository-label-create-label.contract.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  manageLabelsForActor,
  readLabelsForActor,
} from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'

export async function POST({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(request, createLabelContract, (input) =>
    httpResult(
      withPrincipal(request, input, async (actor) => {
        const scope = { ...params, subject: actor.subject }
        const result = await manageLabelsForActor(actor, {
          ...scope,
          id: input.requestId,
          action: 'create',
          version: 0,
          ...labelFields(input),
        })
        if (result.status !== 'ok') return result
        const list = await readLabelsForActor(actor, scope)
        if (list.status !== 'ok') return list
        const row = list.labels.find((item) => item.id === input.requestId)
        if (!row || row.version !== 1) return { status: 'conflict' as const }
        return {
          status: 'ok' as const,
          ...projectLabel(
            new URL(repositoryPaths(route.owner, route.repo).url + '/labels', request.url).href,
            row,
          ),
        }
      }),
    ),
  )
}
