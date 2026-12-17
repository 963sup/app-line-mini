import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { operateDirectTask } from '../../../../contexts/project/contracts/application.ts'
import type { TaskRequest } from '../../../../contexts/project/contracts/operations/task/task.contract.ts'
import {
  adminFirestore,
  firestoreTransaction,
  firestoreUnitOfWork,
} from '../../../../infrastructure/index.server.ts'
import { directTaskOperations } from '../../../../infrastructure/persistence/project/firestore/task.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { readRepositorySummary } from '../../repository/collaboration.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'

/** Resolve the current owner and task scope within the same transaction as the read or write. */
export async function performTask(
  { subject }: Principal,
  input: TaskRequest,
  db = adminFirestore(),
) {
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' } as const
  return firestoreUnitOfWork(db).run((scope) => performTaskInScope(scope, subject, input))
}

/** Join the caller's transaction for a scheduled source operation, preserving its authorization. */
export function performTaskInScope(scope: TransactionScope, subject: string, input: TaskRequest) {
  if (!matchesRequiredSubject(subject, input.subject))
    return Promise.resolve({ status: 'forbidden' } as const)
  const { db } = firestoreTransaction(scope)
  return operateDirectTask(subject, input, {
    now: Date.now,
    personalAccess: (ownerId) => readResourceOwnerAccess(subject, ownerId, scope),
    repositoryAccess: (id) => readRepositorySummary(scope, id, subject),
    ...directTaskOperations(scope),
    preparePersonalTaskDraft: firestoreProjects(db).preparePersonalTaskDraft(scope, subject),
  })
}
