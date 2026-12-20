import type { UnitOfWork } from '../../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import type { Firestore } from 'firebase-admin/firestore'
import { adminFirestore } from './firebase-admin-firestore.server.ts'
import { runFirestoreTransaction } from './firebase-admin-native-transaction.server.ts'

/** Firestore owns isolation, retries and commit; every attempt gets a new expiring scope. */
export function firestoreUnitOfWork(db = adminFirestore()): UnitOfWork {
  return { run: (work) => runFirestoreTransaction(db, (_transaction, scope) => work(scope)) }
}

/** A provider-native consistent read snapshot, without a write transaction or a new Core abstraction. */
export function readFirestoreSnapshot<T>(
  db: Firestore,
  work: (scope: TransactionScope) => Promise<T>,
) {
  return runFirestoreTransaction(db, (_transaction, scope) => work(scope), { readOnly: true })
}
