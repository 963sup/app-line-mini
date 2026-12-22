import { repositoryIdentity } from '../../../../../contracts/repository-projection.schema.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { readAddressForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { readAddressContract } from '../../../../../contracts/repository-read-address.contract.ts'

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
      return { ...repositoryIdentity(r.id, r.owner.login, r.name), ...r }
    },
    {},
    (body) => ({ ...Object(body), ...params }),
  )
}
