import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { withFirestoreAttemptScope } from './firebase-admin-transaction-scope.server.ts'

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
