import { snapshotWorkflow } from '../../../../../contracts/repository-client.api.ts'
import { privateJson } from '../../../../../../../infrastructure/http/response/http-private-json.server.ts'
import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import { isInputRecord } from '../../../../../../../core/operation/operation-record.core.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import {
  manageManualWorkflowForActor,
  readManualWorkflowForActor,
} from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { dispatchWorkflowContract } from '../../../../../contracts/repository-actions-dispatch-workflow.contract.ts'
import { enableWorkflowContract } from '../../../../../contracts/repository-actions-enable-workflow.contract.ts'
import { disableWorkflowContract } from '../../../../../contracts/repository-actions-disable-workflow.contract.ts'
import { cancelWorkflowContract } from '../../../../../contracts/repository-actions-cancel-workflow.contract.ts'
import { rerunWorkflowContract } from '../../../../../contracts/repository-actions-rerun-workflow.contract.ts'
import {
  readManualWorkflowContract,
  workflowProjection,
} from '../../../../../contracts/repository-actions-read-manual-workflow.contract.ts'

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
  params: RepositoryRoute & { workflow_id: string }
}) {
  if (route.workflow_id !== snapshotWorkflow)
    return privateJson({ status: 'not-found', message: 'Not Found' }, 404)
  const params = await resolveRepositoryRoute(request, { owner: route.owner, repo: route.repo })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    dispatchWorkflowContract,
    async (input) => {
      const { ref, inputs, return_run_details: _, ...scope } = input
      const result = await httpResult(
        withPrincipal(
          request,
          { ...scope, branch: ref, expectedHeadCommitId: inputs.expectedHeadCommitId },
          manageManualWorkflowForActor,
        ),
      )
      if (result.status !== 'ok') return result
      if (!result.runId) throw Error('Missing committed run identifier')
      const path =
        '/' +
        encodeURIComponent(route.owner) +
        '/' +
        encodeURIComponent(route.repo) +
        '/actions/runs/' +
        encodeURIComponent(result.runId)
      return {
        status: 'ok' as const,
        workflow_run_id: result.runId,
        run_url: new URL('/api/repos' + path, request.url).href,
        html_url: new URL(path, request.url).href,
      }
    },
    { limit: 422 },
    (body) => bind(body, params, 'dispatch'),
  )
}

export async function enableWorkflow({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { workflow_id: string }
}) {
  if (route.workflow_id !== snapshotWorkflow)
    return privateJson({ status: 'not-found', message: 'Not Found' }, 404)
  const params = await resolveRepositoryRoute(request, { owner: route.owner, repo: route.repo })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    enableWorkflowContract,
    (input) => httpResult(withPrincipal(request, input, manageManualWorkflowForActor)),
    { limit: 422 },
    (body) => bind(body, params, 'enable'),
  )
}

export async function disableWorkflow({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { workflow_id: string }
}) {
  if (route.workflow_id !== snapshotWorkflow)
    return privateJson({ status: 'not-found', message: 'Not Found' }, 404)
  const params = await resolveRepositoryRoute(request, { owner: route.owner, repo: route.repo })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    disableWorkflowContract,
    (input) => httpResult(withPrincipal(request, input, manageManualWorkflowForActor)),
    { limit: 422 },
    (body) => bind(body, params, 'disable'),
  )
}

export async function cancelWorkflow({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { run_id: string }
}) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    runId: route.run_id,
  })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    cancelWorkflowContract,
    (input) => httpResult(withPrincipal(request, input, manageManualWorkflowForActor)),
    { limit: 422 },
    (body) => bind(body, params, 'cancel'),
  )
}

export async function rerunWorkflow({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { run_id: string }
}) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    runId: route.run_id,
  })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    rerunWorkflowContract,
    (input) => httpResult(withPrincipal(request, input, manageManualWorkflowForActor)),
    { limit: 422 },
    (body) => bind(body, params, 'rerun'),
  )
}

export async function readWorkflow({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { workflow_id: string }
}) {
  if (route.workflow_id !== snapshotWorkflow)
    return privateJson({ status: 'not-found', message: 'Not Found' }, 404)
  const params = await resolveRepositoryRoute(request, { owner: route.owner, repo: route.repo })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    readManualWorkflowContract,
    (input) => withPrincipal(request, input, readManualWorkflowForActor),
    {},
    () => {
      const query = new URL(request.url).searchParams
      if (query.size && (query.size !== 1 || query.get('badge') !== '1'))
        throw Error('Invalid workflow query')
      return params
    },
    (result) =>
      result.status === 'ok'
        ? { ...result, ...workflowProjection(route, params.repositoryId, result) }
        : result,
    undefined,
    new URL(request.url).searchParams.get('badge') === '1'
      ? (value) => {
          if (!isInputRecord(value)) throw Error('Missing workflow')
          const active = value.state === 'active'
          return new Response(
            '<svg xmlns="http://www.w3.org/2000/svg" width="184" height="24" role="img"><rect width="184" height="24" rx="4" fill="' +
              (active ? '#176b43' : '#565e69') +
              '"/><text x="92" y="16" text-anchor="middle" fill="white" font-family="sans-serif" font-size="12">Snapshot inventory · ' +
              (active ? 'active' : 'disabled') +
              '</text></svg>',
            {
              headers: {
                'content-type': 'image/svg+xml',
                'cache-control': 'private, no-store',
                'content-security-policy': "default-src 'none'",
              },
            },
          )
        }
      : undefined,
  )
}
