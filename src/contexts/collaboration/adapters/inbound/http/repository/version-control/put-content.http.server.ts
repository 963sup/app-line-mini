import * as v from 'valibot'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { manageVersionControlForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import { withRouteIdentity } from './version-control.http.server.ts'
import { contentReceipt } from '../../../../../contracts/repository-version-resource.schema.ts'
import { putContentContract } from '../../../../../contracts/repository-version-control-put-content.contract.ts'

export async function PUT({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { path: string }
}) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    resourceId: route.path,
  })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    putContentContract,
    async (input) => {
      const result = await httpResult(
        withPrincipal(request, { ...input, action: 'push' as const }, manageVersionControlForActor),
      )
      return result.status === 'ok' && result.commitId
        ? contentReceipt(route, result.commitId, input.content)
        : v.parse(putContentContract.output, result)
    },
    { limit: 422 },
    withRouteIdentity(params),
  )
}
