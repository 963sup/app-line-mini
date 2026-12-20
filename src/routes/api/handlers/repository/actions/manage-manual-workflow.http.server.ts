import { isInputRecord } from '../../../../../core/operation/operation-record.core.ts'
import { withPrincipal } from '../../../../../bootstrap/bootstrap-public.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import {
  manageManualWorkflowForActor,
  readManualWorkflowForActor,
} from '../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { dispatchWorkflowContract } from '../../../../../contexts/collaboration/contracts/repository-actions-dispatch-workflow.contract.ts'
import { enableWorkflowContract } from '../../../../../contexts/collaboration/contracts/repository-actions-enable-workflow.contract.ts'
import { disableWorkflowContract } from '../../../../../contexts/collaboration/contracts/repository-actions-disable-workflow.contract.ts'
import { cancelWorkflowContract } from '../../../../../contexts/collaboration/contracts/repository-actions-cancel-workflow.contract.ts'
import { rerunWorkflowContract } from '../../../../../contexts/collaboration/contracts/repository-actions-rerun-workflow.contract.ts'
import { readManualWorkflowContract } from '../../../../../contexts/collaboration/contracts/repository-actions-read-manual-workflow.contract.ts'

type Resource = { ownerId: string; repositoryId: string }
function bind(body: unknown, params: Resource & { runId?: string }, action: string) {
  if (!isInputRecord(body)) throw Error('invalid body')
  for (const [key, value] of Object.entries({ ...params, action }))
    if (body[key] !== undefined && body[key] !== value) throw Error('resource mismatch')
  return { ...body, ...params, action }
}

export function dispatchWorkflow({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    dispatchWorkflowContract,
    (input) => withPrincipal(request, input, manageManualWorkflowForActor),
    { limit: 422 },
    (body) => bind(body, params, 'dispatch'),
  )
}

export function enableWorkflow({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    enableWorkflowContract,
    (input) => withPrincipal(request, input, manageManualWorkflowForActor),
    { limit: 422 },
    (body) => bind(body, params, 'enable'),
  )
}

export function disableWorkflow({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    disableWorkflowContract,
    (input) => withPrincipal(request, input, manageManualWorkflowForActor),
    { limit: 422 },
    (body) => bind(body, params, 'disable'),
  )
}

export function cancelWorkflow({
  request,
  params,
}: {
  request: Request
  params: Resource & { runId: string }
}) {
  return contractJsonEndpoint(
    request,
    cancelWorkflowContract,
    (input) => withPrincipal(request, input, manageManualWorkflowForActor),
    { limit: 422 },
    (body) => bind(body, params, 'cancel'),
  )
}

export function rerunWorkflow({
  request,
  params,
}: {
  request: Request
  params: Resource & { runId: string }
}) {
  return contractJsonEndpoint(
    request,
    rerunWorkflowContract,
    (input) => withPrincipal(request, input, manageManualWorkflowForActor),
    { limit: 422 },
    (body) => bind(body, params, 'rerun'),
  )
}

export function readWorkflow({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    readManualWorkflowContract,
    (input) => withPrincipal(request, input, readManualWorkflowForActor),
    {},
    () => params,
  )
}
