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
    (data) => httpResult(withPrincipal(request, data, readAddressForActor)),
    {},
    (body) => ({ ...Object(body), ...params }),
  )
}
