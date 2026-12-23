import { createHash } from 'node:crypto'
import { stableTupleKey } from '../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import {
  deleteActionRun,
  submitManualWorkflow,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type {
  VersionScope,
  WorkflowCommand,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  firestoreManualWorkflow,
  readManualWorkflow,
} from '../../../dependencies/repository/firestore/repository-manual-workflow.server.ts'
/** Bind the source workflow store and stable receipt facts. */
export function manageManualWorkflowForActor(actor: Principal, input: WorkflowCommand) {
  const db = adminFirestore()
  const store = firestoreManualWorkflow(db, input.repositoryId, actor.subject, input.requestId)
  return submitManualWorkflow(
    actor.subject,
    input,
    store,
    {
      id: stableTupleKey([input.repositoryId, actor.subject, input.requestId]),
      at: Date.now(),
      fingerprint: createHash('sha256').update(JSON.stringify(input)).digest('hex'),
    },
    (error) => console.error('Workflow remains queued for retry', error),
  )
}
/** Bind deletion to the same repository transaction used by dispatch and rerun. */
export function deleteActionRunForActor(
  actor: Principal,
  scope: Omit<VersionScope, 'subject'>,
  runId: string,
) {
  return deleteActionRun(
    actor.subject,
    scope,
    runId,
    firestoreManualWorkflow(adminFirestore(), scope.repositoryId),
  )
}
export function readManualWorkflowForActor(
  actor: Principal,
  input: Omit<VersionScope, 'subject'> & { subject?: string },
) {
  if (input.subject !== undefined && actor.subject !== input.subject)
    return { status: 'forbidden' } as const
  return readManualWorkflow(adminFirestore(), actor.subject, input.ownerId, input.repositoryId)
}
