import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import {
  operateTaskForActor,
  preparePersonalTaskDraft,
} from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type { TaskRequest } from '../../../../contexts/collaboration/contracts/project-task-task.contract.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { directTaskOperations } from '../../../../contexts/collaboration/adapters/outbound/persistence/project/firestore/project-task.server.ts'
import { projectTaskDestination } from '../../../../contexts/collaboration/adapters/outbound/persistence/project/firestore/project-main.server.ts'
import {
  readRepositorySummary,
  readVisibleIssueSource,
} from '../../repository/repository-collaboration.server.ts'
import { readResourceOwnerAccess } from '../../iam/iam-resource-owner-access.server.ts'

/** Resolve the current owner and task scope within the same transaction as the read or write. */
export function performTask({ subject }: Principal, input: TaskRequest, db = adminFirestore()) {
  return operateTaskForActor(subject, input, firestoreUnitOfWork(db).run, (scope) =>
    taskPorts(scope, subject),
  )
}

/** Join the caller's transaction for a scheduled source operation. */
export function performTaskInScope(scope: TransactionScope, subject: string, input: TaskRequest) {
  return operateTaskForActor(
    subject,
    input,
    (work) => work(scope),
    (current) => taskPorts(current, subject),
  )
}

function taskPorts(scope: TransactionScope, subject: string) {
  return {
    now: Date.now,
    personalAccess: (ownerId: string) => readResourceOwnerAccess(subject, ownerId, scope),
    repositoryAccess: (id: string) => readRepositorySummary(scope, id, subject),
    ...directTaskOperations(scope),
    preparePersonalTaskDraft: preparePersonalTaskDraft(subject, {
      ...projectTaskDestination(scope),
      issue: (id) => readVisibleIssueSource(scope, id, subject),
    }),
  }
}
