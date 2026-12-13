/** @publicServerContract */
import { firestoreProjects } from '../../dependencies/project/firestore/project.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreTransaction } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

export function readProjectList(
  ownerId: string,
  subject: string,
  page?: { after?: string; limit: number },
): Promise<{ id: string; ownerId: string; title: string; number: number }[]> {
  return firestoreProjects(adminFirestore()).summaries(ownerId, subject, page)
}

export function hasOwnedProjects(scope: TransactionScope, ownerId: string): Promise<boolean> {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreProjects(db).hasOwnedProjects(transaction, ownerId)
}

export function readProjectBindingScope(scope: TransactionScope, projectId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreProjects(db).bindingScope(transaction, projectId)
}

/** Project-owned deadline projection with the caller's read/commit scope. */
export function readProjectDateDeadline(
  scope: TransactionScope,
  subject: string,
  projectId: string,
  itemId: string,
  fieldId: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreProjects(db).readDateDeadline(
    transaction,
    scope,
    subject,
    projectId,
    itemId,
    fieldId,
  )
}
