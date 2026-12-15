import { run as configureTriggers } from '../../../../routes/functions/repository/actions/configure-workflow-triggers.functions'
import { snapshotWorkflow } from '../../../../contexts/repository/contracts/client'
import type { WorkflowCommand } from '../../../../contexts/repository/contracts/client'

type Result =
  | { status: 'ok'; runId?: string }
  | { status: 'forbidden' | 'not-found' | 'conflict' | 'invalid' | 'limit' | 'unauthenticated' }
export async function manageWorkflow({ data }: { data: WorkflowCommand }): Promise<Result> {
  if (data.action === 'configureTriggers') return configureTriggers({ data })
  const root =
    '/api/repositories/' +
    encodeURIComponent(data.ownerId) +
    '/' +
    encodeURIComponent(data.repositoryId) +
    '/actions'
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
  const result = (await response.json()) as Result | null
  if (!result || typeof result.status !== 'string' || (result.status === 'ok' && !response.ok))
    throw Error('Workflow response not confirmed')
  return result
}
