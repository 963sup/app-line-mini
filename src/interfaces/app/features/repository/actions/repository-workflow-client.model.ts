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
    body: JSON.stringify(data),
  })
  if (response.status === 204 && (data.action === 'enable' || data.action === 'disable'))
    return { status: 'ok' }
  const result = (await response.json()) as Result | null
  if (!result || typeof result.status !== 'string' || (result.status === 'ok' && !response.ok))
    throw Error('Workflow response not confirmed')
  return result
}
