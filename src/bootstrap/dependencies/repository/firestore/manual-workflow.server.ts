import type { Firestore } from 'firebase-admin/firestore'
import {
  readManualWorkflow as read,
  retryManualWorkflows as retry,
} from '../../../../contexts/repository/contracts/application.ts'
import {
  firestoreManualWorkflow as sourceWorkflow,
  pendingManualWorkflows,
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
