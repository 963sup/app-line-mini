import type { AdminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { stableTupleKey } from '../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import { snapshotWorkflow } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'
import type { IssueClosed } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'
import {
  readManualWorkflow as read,
  retryManualWorkflows as retry,
  triggerAutomaticWorkflow,
  triggerScheduledWorkflows,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import {
  dueWorkflowSchedules,
  firestoreWorkflowForScope,
  pendingManualWorkflows,
  firestoreManualWorkflow as sourceWorkflow,
} from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-manual-workflow.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'

/** Inject the same repository access and durable queue into the source workflow use cases. */
export const firestoreManualWorkflow = sourceWorkflow.bind(undefined, firestoreRepositories)
export function readManualWorkflow(
  db: AdminFirestore,
  subject: string,
  ownerId: string,
  repositoryId: string,
) {
  return read(subject, ownerId, firestoreManualWorkflow(db, repositoryId))
}
export function retryManualWorkflows(db: AdminFirestore) {
  return retry(
    () => pendingManualWorkflows(db),
    (id) => firestoreManualWorkflow(db, id),
  )
}

const occurrenceId = (repositoryId: string, key: string) =>
  stableTupleKey([repositoryId, snapshotWorkflow, key])

/** The immutable event is handled under the same transaction as its delivery acknowledgement. */
export function triggerIssueClosureWorkflow(scope: TransactionScope, event: IssueClosed) {
  return triggerAutomaticWorkflow(
    event.repositoryId,
    {
      type: 'issue.closed',
      now: Date.now(),
      id: event.id,
      occurredAt: event.occurredAt,
      actorId: event.actorId,
    },
    firestoreWorkflowForScope(firestoreRepositories, scope, event.repositoryId),
    (key) => occurrenceId(event.repositoryId, key),
  )
}

export function triggerDueWorkflows(db: AdminFirestore, now = Date.now()) {
  return triggerScheduledWorkflows(
    now,
    (at) => dueWorkflowSchedules(db, at),
    (id) => firestoreManualWorkflow(db, id),
    occurrenceId,
    (reason) => console.error(reason),
  )
}
