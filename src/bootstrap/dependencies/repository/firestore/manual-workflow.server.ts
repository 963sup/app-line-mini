import { createHash } from 'node:crypto'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { snapshotWorkflow } from '../../../../contexts/repository/contracts/index.ts'
import type { IssueClosed } from '../../../../contexts/repository/contracts/index.ts'
import type { Firestore } from 'firebase-admin/firestore'
import {
  readManualWorkflow as read,
  retryManualWorkflows as retry,
  triggerAutomaticWorkflow,
} from '../../../../contexts/repository/contracts/application.ts'
import {
  dueWorkflowSchedules,
  firestoreWorkflowForScope,
  pendingManualWorkflows,
  firestoreManualWorkflow as sourceWorkflow,
} from '../../../../infrastructure/persistence/repository/firestore/manual-workflow.server.ts'
import { firestoreRepositories } from './repository.server.ts'

/** Inject the same repository access and durable queue into the source workflow use cases. */
export const firestoreManualWorkflow = sourceWorkflow.bind(undefined, firestoreRepositories)
export function readManualWorkflow(
  db: Firestore,
  subject: string,
  ownerId: string,
  repositoryId: string,
) {
  return read(subject, ownerId, firestoreManualWorkflow(db, repositoryId))
}
export function retryManualWorkflows(db: Firestore) {
  return retry(
    () => pendingManualWorkflows(db),
    (id) => firestoreManualWorkflow(db, id),
  )
}

const occurrenceId = (repositoryId: string, key: string) =>
  createHash('sha256')
    .update(JSON.stringify([repositoryId, snapshotWorkflow, key]))
    .digest('hex')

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

/** Process a bounded set of due UTC slots; a failed transaction remains due. */
export async function triggerDueWorkflows(db: Firestore, now = Date.now()) {
  const ids = await dueWorkflowSchedules(db, now)
  const results = await Promise.allSettled(
    ids.map((repositoryId) =>
      triggerAutomaticWorkflow(
        repositoryId,
        { type: 'schedule', now },
        firestoreManualWorkflow(db, repositoryId),
        (key) => occurrenceId(repositoryId, key),
      ),
    ),
  )
  for (const result of results) if (result.status === 'rejected') console.error(result.reason)
  return results.filter((result) => result.status === 'rejected').length
}
