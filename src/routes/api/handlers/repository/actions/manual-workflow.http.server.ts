import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { manageManualWorkflowForActor } from '../../../../../bootstrap/operations/repository/actions/manual-workflow.server.ts'
type Resource = { ownerId: string; repositoryId: string }
function bind(body: unknown, params: Resource & { runId?: string }, action: string) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('invalid body')
  const fields = body as Record<string, unknown>
  for (const [key, value] of Object.entries({ ...params, action }))
    if (fields[key] !== undefined && fields[key] !== value) throw Error('resource mismatch')
  return { ...fields, ...params, action }
}

import { contract as dispatchWorkflowContract } from '../../../../../contexts/repository/contracts/operations/actions/dispatch-workflow.contract.ts'
export function dispatchWorkflow({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    dispatchWorkflowContract,
    (input) => withPrincipal(request, input, manageManualWorkflowForActor),
    { limit: 422 },
    (body) => bind(body, params, 'dispatch'),
  )
}

import { contract as enableWorkflowContract } from '../../../../../contexts/repository/contracts/operations/actions/enable-workflow.contract.ts'
export function enableWorkflow({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    enableWorkflowContract,
    (input) => withPrincipal(request, input, manageManualWorkflowForActor),
    { limit: 422 },
    (body) => bind(body, params, 'enable'),
  )
}

import { contract as disableWorkflowContract } from '../../../../../contexts/repository/contracts/operations/actions/disable-workflow.contract.ts'
export function disableWorkflow({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    disableWorkflowContract,
    (input) => withPrincipal(request, input, manageManualWorkflowForActor),
    { limit: 422 },
    (body) => bind(body, params, 'disable'),
  )
}

import { contract as cancelWorkflowContract } from '../../../../../contexts/repository/contracts/operations/actions/cancel-workflow.contract.ts'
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

import { contract as rerunWorkflowContract } from '../../../../../contexts/repository/contracts/operations/actions/rerun-workflow.contract.ts'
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

import { contract as readContract } from '../../../../../contexts/repository/contracts/operations/actions/read-manual-workflow.contract.ts'
import { readManualWorkflowForActor } from '../../../../../bootstrap/operations/repository/actions/manual-workflow.server.ts'
export function readWorkflow({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    readContract,
    (input) => withPrincipal(request, input, readManualWorkflowForActor),
    {},
    () => params,
  )
}
