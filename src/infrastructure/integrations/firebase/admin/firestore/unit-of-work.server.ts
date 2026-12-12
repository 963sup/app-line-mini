import type { UnitOfWork } from '../../../../../core/transaction/unit-of-work.ts'
import { adminFirestore } from './firestore.server.ts'
import { withFirestoreTransactionScope } from './transaction-scope.server.ts'

/** Firestore owns isolation, retries and commit; every attempt gets a new expiring scope. */
export function firestoreUnitOfWork(db = adminFirestore()): UnitOfWork {
  return {
    run: (work) =>
      db.runTransaction((transaction) => withFirestoreTransactionScope(db, transaction, work)),
  }
}
