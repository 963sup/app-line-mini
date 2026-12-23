import { workflowRoot } from './repository-workflow-root.model'
import { run as configureTriggers } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/actions/configure-workflow-triggers.functions'
import { snapshotWorkflow } from '../../../../../contexts/collaboration/contracts/repository-client.api'
import type { WorkflowCommand } from '../../../../../contexts/collaboration/contracts/repository-client.api'

type Result =
  | { status: 'ok'; runId?: string }
  | { status: 'forbidden' | 'not-found' | 'conflict' | 'invalid' | 'limit' | 'unauthenticated' }
export async function manageWorkflow({ data }: { data: WorkflowCommand }): Promise<Result> {
  if (data.action === 'configureTriggers') return configureTriggers({ data })
  const root = await workflowRoot(data.subject, data.ownerId, data.repositoryId)
  const path =
    data.action === 'cancel' || data.action === 'rerun'
      ? '/runs/' + encodeURIComponent(data.runId) + '/' + data.action
      : '/workflows/' +
        snapshotWorkflow +
        '/' +
        (data.action === 'dispatch' ? 'dispatches' : data.action)
  const response = await fetch(root + path, {
    method: data.action === 'enable' || data.action === 'disable' ? 'PUT' : 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(
      data.action === 'dispatch'
        ? {
            subject: data.subject,
            requestId: data.requestId,
            ref: data.branch,
            inputs: { expectedHeadCommitId: data.expectedHeadCommitId },
            return_run_details: true,
          }
        : data,
    ),
  })
  if (response.status === 204 && (data.action === 'enable' || data.action === 'disable'))
    return { status: 'ok' }
  const result = (await response.json()) as Result | null
  if (data.action === 'rerun' || data.action === 'cancel') {
    if (
      response.status === (data.action === 'rerun' ? 201 : 202) &&
      result &&
      typeof result === 'object' &&
      !Array.isArray(result) &&
      !Object.keys(result).length
    )
      return { status: 'ok', runId: data.runId }
    if (response.ok) throw Error('Unexpected workflow acknowledgement')
  }
  if (!result || typeof result.status !== 'string' || (result.status === 'ok' && !response.ok))
    throw Error('Workflow response not confirmed')
  if (data.action === 'dispatch' && result.status === 'ok') {
    if (!('workflow_run_id' in result) || typeof result.workflow_run_id !== 'string')
      throw Error('Missing workflow run')
    return { status: 'ok', runId: result.workflow_run_id }
  }
  return result
}
