import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { transactionScopeBrand } from '../../../../core/transaction/transaction-scope.core.ts'
import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'

type Handles = { db: Firestore; transaction: Transaction }
const active = new WeakMap<TransactionScope, Handles>()
const attempts = new WeakMap<Transaction, TransactionScope>()

async function bind<T>(
  db: Firestore,
  transaction: Transaction,
  work: (scope: TransactionScope) => T | Promise<T>,
  attempt: boolean,
) {
  const scope: TransactionScope = Object.freeze({ [transactionScopeBrand]: true })
  active.set(scope, { db, transaction })
  if (attempt) attempts.set(transaction, scope)
  try {
    return await work(scope)
  } finally {
    if (attempt) attempts.delete(transaction)
    active.delete(scope)
  }
}

/** One root scope per native callback attempt. SDK retries may reuse the Transaction object,
 * so the registry is installed and removed at each callback boundary, not per SDK instance.
 */
export function withFirestoreAttemptScope<T>(
  db: Firestore,
  transaction: Transaction,
  work: (scope: TransactionScope) => T | Promise<T>,
) {
  if (attempts.has(transaction)) throw Error('交易嘗試已存在有效範圍')
  return bind(db, transaction, work, true)
}

/** Join the active attempt. For an externally supplied native transaction, bind a scope
 * only for this callback. Neither path opens a transaction.
 */
export async function withFirestoreTransactionScope<T>(
  db: Firestore,
  transaction: Transaction,
  work: (scope: TransactionScope) => T | Promise<T>,
) {
  const scope = attempts.get(transaction)
  if (!scope) return bind(db, transaction, work, false)
  if (firestoreTransaction(scope).db !== db) throw Error('交易範圍與資料庫不一致')
  return work(scope)
}

/** Only technology adapters may resolve a live scope to native handles. */
export function firestoreTransaction(scope: TransactionScope) {
  const handles = active.get(scope)
  if (!handles) throw new Error('交易範圍已結束')
  return handles
}
