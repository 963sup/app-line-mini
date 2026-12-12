import type { UnitOfWork } from '../../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../../core/transaction/scope.ts'
import type { Firestore } from 'firebase-admin/firestore'
import { adminFirestore } from './firestore.server.ts'
import { withFirestoreTransactionScope } from './transaction-scope.server.ts'

function execute<T>(
  db: Firestore,
  work: (scope: TransactionScope) => Promise<T>,
  readOnly: boolean,
) {
  const attempt = (transaction: import('firebase-admin/firestore').Transaction) =>
    withFirestoreTransactionScope(db, transaction, work)
  return readOnly ? db.runTransaction(attempt, { readOnly: true }) : db.runTransaction(attempt)
}

/** Firestore owns isolation, retries and commit; every attempt gets a new expiring scope. */
export function firestoreUnitOfWork(db = adminFirestore()): UnitOfWork {
  return { run: (work) => execute(db, work, false) }
}

/** A provider-native consistent read snapshot, without a write transaction or a new Core abstraction. */
export function readFirestoreSnapshot<T>(
  db: Firestore,
  work: (scope: TransactionScope) => Promise<T>,
) {
  return execute(db, work, true)
}
