import {
  manageRepositoryContract,
  repositoryTarget,
} from '../../../../../contracts/repository-manage-repository.contract.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { manageRepositoryForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'

import { resolveRepositoryRoute } from './resolve-repository.http.server.ts'
import type { RepositoryRoute } from './resolve-repository.http.server.ts'
import { deleteRepositoryContract } from '../../../../../contracts/repository-delete-repository.contract.ts'
import { isInputRecord } from '../../../../../../../core/operation/operation-record.core.ts'

type RouteRequest = { request: Request; params: RepositoryRoute }
function patch(body: unknown) {
  if (!isInputRecord(body)) throw Error('Invalid patch')
  const fields = Object.keys(body).filter((key) => key !== 'expectedVersion')
  if (fields.length === 1) {
    if ('name' in body) return { ...body, action: 'rename' }
    if ('description' in body) return { ...body, action: 'set-description' }
    if (typeof body.archived === 'boolean')
      return {
        action: body.archived ? 'archive' : 'unarchive',
        expectedVersion: body.expectedVersion,
      }
  }
  if (
    'address' in body &&
    fields.every((key) =>
      ['address', 'addressCenter', 'addressRadiusMeters', 'additionalSites'].includes(key),
    )
  )
    return { ...body, action: 'set-address' }
  throw Error('Expected a single repository update')
}
export async function PATCH({ request, params }: RouteRequest) {
  const resource = await resolveRepositoryRoute(request, params)
  if (resource instanceof Response) return resource
  return contractJsonEndpoint(
    request,
    manageRepositoryContract,
    (data) => httpResult(withPrincipal(request, data, manageRepositoryForActor)),
    {},
    (body) => ({ ...patch(body), ...repositoryTarget(resource) }),
  )
}
export async function DELETE({ request, params }: RouteRequest) {
  const resource = await resolveRepositoryRoute(request, params)
  if (resource instanceof Response) return resource
  return contractJsonEndpoint(
    request,
    deleteRepositoryContract,
    (data) => httpResult(withPrincipal(request, data, manageRepositoryForActor)),
    {},
    (body) => {
      if (!isInputRecord(body) || Object.keys(body).some((key) => key !== 'expectedVersion'))
        throw Error('Unexpected delete fields')
      return { action: 'delete', target: { ...repositoryTarget(resource), ...body } }
    },
  )
}
