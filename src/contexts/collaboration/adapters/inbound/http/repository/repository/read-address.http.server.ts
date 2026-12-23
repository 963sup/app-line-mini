import {
  repositoryIdentity,
  repositoryOwner,
} from '../../../../../contracts/repository-projection.schema.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { readAddressForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { readAddressContract } from '../../../../../contracts/repository-read-address.contract.ts'

/** Recheck a resolved repository ID and owner before nesting it in another HTTP resource. */
export async function relatedRepository(
  actor: Parameters<typeof readAddressForActor>[0],
  scope: { ownerId: string; repositoryId: string },
  request: Request,
  route: { owner: string; repo: string },
) {
  const current = await readAddressForActor(actor, { owner: route.owner, repo: route.repo })
  if (
    current.status !== 'ok' ||
    current.id !== scope.repositoryId ||
    current.owner.id !== scope.ownerId
  )
    return
  return {
    ...repositoryIdentity(
      current.id,
      repositoryOwner(request, current.owner.id, current.owner.login),
      current.name,
    ),
    description: current.description,
    private: current.private,
    fork: current.fork,
  }
}

export function readAddress({
  request,
  params,
}: {
  request: Request
  params: { owner: string; repo: string }
}) {
  return contractJsonEndpoint(
    request,
    readAddressContract,
    async (data) => {
      const r = await httpResult(withPrincipal(request, data, readAddressForActor))
      if (r.status !== 'ok') return r
      return {
        ...r,
        ...repositoryIdentity(r.id, repositoryOwner(request, r.owner.id, r.owner.login), r.name),
        url: r.url,
        html_url: r.html_url,
      }
    },
    {},
    (body) => ({ ...Object(body), ...params }),
  )
}
