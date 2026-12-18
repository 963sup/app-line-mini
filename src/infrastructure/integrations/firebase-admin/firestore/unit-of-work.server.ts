import type { UnitOfWork } from '../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type { Firestore } from 'firebase-admin/firestore'
import { adminFirestore } from './firestore.server.ts'
import { runFirestoreTransaction } from './native-transaction.server.ts'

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
