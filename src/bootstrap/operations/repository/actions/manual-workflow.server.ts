import { createHash } from 'node:crypto'
import type { Principal } from '../../../../core/identity/principal.ts'
import {
  manageManualWorkflow,
  executeManualWorkflow,
  type WorkflowCommand,
  type VersionScope,
} from '../../../../contexts/repository/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import {
  firestoreManualWorkflow,
  readManualWorkflow,
} from '../../../dependencies/repository/firestore/manual-workflow.server.ts'
export async function manageManualWorkflowForActor(actor: Principal, input: WorkflowCommand) {
  const db = adminFirestore()
  const store = firestoreManualWorkflow(db, input.repositoryId, actor.subject, input.requestId)
  const result = await manageManualWorkflow(actor.subject, input, store, {
    id: createHash('sha256')
      .update(JSON.stringify([input.repositoryId, actor.subject, input.requestId]))
      .digest('hex'),
    at: Date.now(),
    fingerprint: createHash('sha256').update(JSON.stringify(input)).digest('hex'),
  })
  if (
    result.status === 'ok' &&
    result.runId &&
    (input.action === 'dispatch' || input.action === 'rerun')
  ) {
    try {
      await executeManualWorkflow(input, result.runId, store)
    } catch (error) {
      console.error('Workflow remains queued for retry', error)
    }
  }
  return result
}
export function readManualWorkflowForActor(
  actor: Principal,
  input: Omit<VersionScope, 'subject'> & { subject?: string },
) {
  if (input.subject !== undefined && actor.subject !== input.subject)
    return { status: 'forbidden' } as const
  return readManualWorkflow(adminFirestore(), actor.subject, input.ownerId, input.repositoryId)
}
