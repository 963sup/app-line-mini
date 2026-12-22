import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import { isInputRecord } from '../../../../../../../core/operation/operation-record.core.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { contractJsonEndpoint } from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import {
  manageManualWorkflowForActor,
  readManualWorkflowForActor,
} from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { dispatchWorkflowContract } from '../../../../../contracts/repository-actions-dispatch-workflow.contract.ts'
import { enableWorkflowContract } from '../../../../../contracts/repository-actions-enable-workflow.contract.ts'
import { disableWorkflowContract } from '../../../../../contracts/repository-actions-disable-workflow.contract.ts'
import { cancelWorkflowContract } from '../../../../../contracts/repository-actions-cancel-workflow.contract.ts'
import { rerunWorkflowContract } from '../../../../../contracts/repository-actions-rerun-workflow.contract.ts'
import { readManualWorkflowContract } from '../../../../../contracts/repository-actions-read-manual-workflow.contract.ts'

type Resource = { ownerId: string; repositoryId: string }
function bind(body: unknown, params: Resource & { runId?: string }, action: string) {
  if (!isInputRecord(body)) throw Error('invalid body')
  for (const [key, value] of Object.entries({ ...params, action }))
    if (body[key] !== undefined && body[key] !== value) throw Error('resource mismatch')
  return { ...body, ...params, action }
}

export async function dispatchWorkflow({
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
    dispatchWorkflowContract,
    (input) => withPrincipal(request, input, manageManualWorkflowForActor),
    { limit: 422 },
    (body) => bind(body, params, 'dispatch'),
  )
}

export async function enableWorkflow({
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
    enableWorkflowContract,
    (input) => withPrincipal(request, input, manageManualWorkflowForActor),
    { limit: 422 },
    (body) => bind(body, params, 'enable'),
  )
}

export async function disableWorkflow({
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
    disableWorkflowContract,
    (input) => withPrincipal(request, input, manageManualWorkflowForActor),
    { limit: 422 },
    (body) => bind(body, params, 'disable'),
  )
}

export async function cancelWorkflow({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { runId: string }
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    cancelWorkflowContract,
    (input) => withPrincipal(request, input, manageManualWorkflowForActor),
    { limit: 422 },
    (body) => bind(body, params, 'cancel'),
  )
}

export async function rerunWorkflow({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { runId: string }
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    rerunWorkflowContract,
    (input) => withPrincipal(request, input, manageManualWorkflowForActor),
    { limit: 422 },
    (body) => bind(body, params, 'rerun'),
  )
}

export async function readWorkflow({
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
    readManualWorkflowContract,
    (input) => withPrincipal(request, input, readManualWorkflowForActor),
    {},
    () => params,
  )
}
