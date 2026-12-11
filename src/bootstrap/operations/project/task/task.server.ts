import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { operateDirectTask } from '../../../../contexts/project/contracts/application.ts'
import type { TaskRequest } from '../../../../contexts/project/contracts/operations/task/task.contract.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  projectTaskStore,
  listNativeTasks,
  listUserTasks,
  userTaskStore,
} from '../../../../infrastructure/persistence/project/firestore/task.server.ts'
import { readRepositorySummary } from '../../repository/collaboration.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'

/** Resolve the current owner and task scope within the same transaction as the read or write. */
export async function performTask(
  { subject }: Principal,
  input: TaskRequest,
  db = adminFirestore(),
) {
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' } as const
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, (scope) =>
      operateDirectTask(subject, input, {
        now: Date.now,
        personalAccess: (ownerId) => readResourceOwnerAccess(subject, ownerId, scope),
        repositoryAccess: (id) => readRepositorySummary(scope, id, subject),
        personalList: (ownerId, cursor) => listUserTasks(db, tx, ownerId, cursor),
        repositoryList: (target, cursor) => listNativeTasks(db, tx, target, cursor),
        personalStore: (ownerId, id) => userTaskStore(db, tx, ownerId, id),
        repositoryStore: (target) => projectTaskStore(db, tx, target),
      }),
    ),
  )
}
