/** @publicServerContract */
import { firestoreProjects } from '../../dependencies/project/firestore/project.server.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreTransaction } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

export function readProjectList(
  ownerId: string,
  subject: string,
): Promise<{ id: string; ownerId: string; title: string; number: number }[]> {
  return firestoreProjects(adminFirestore()).summaries(ownerId, subject)
}

export function hasOwnedProjects(scope: TransactionScope, ownerId: string): Promise<boolean> {
  const { db, transaction } = firestoreTransaction(scope)
  return firestoreProjects(db).hasOwnedProjects(transaction, ownerId)
}
