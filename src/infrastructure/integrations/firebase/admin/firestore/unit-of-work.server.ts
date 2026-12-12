import type { UnitOfWork } from '../../../../../core/transaction/unit-of-work.ts'
import type { TransactionScope } from '../../../../../core/transaction/scope.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { adminFirestore } from './firestore.server.ts'
import { withFirestoreAttemptScope } from './transaction-scope.server.ts'

type NativeOptions = Parameters<Firestore['runTransaction']>[1]

/** One native executor for all Firestore adapter transactions and opaque UnitOfWork calls.
 * Preserve native readTime/readOnly/maxAttempts semantics. The SDK owns commit and replay;
 * its callback owns the lifetime of the single attempt scope.
 * Application and Bootstrap use UnitOfWork / readFirestoreSnapshot, not this native interface.
 */
export function runFirestoreTransaction<T>(
  db: Firestore,
  work: (transaction: Transaction, scope: TransactionScope) => Promise<T>,
  options?: NativeOptions,
): Promise<T> {
  return db.runTransaction(
    (transaction) =>
      withFirestoreAttemptScope(db, transaction, (scope) => work(transaction, scope)),
    options,
  )
}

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
