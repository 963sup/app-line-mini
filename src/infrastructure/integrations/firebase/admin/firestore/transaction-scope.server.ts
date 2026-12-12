import type { Firestore, Transaction } from 'firebase-admin/firestore'
import {
  transactionScopeBrand,
  type TransactionScope,
} from '../../../../../core/transaction/scope.ts'

const active = new WeakMap<TransactionScope, { db: Firestore; transaction: Transaction }>()

/** Bind native handles only for the current attempt; keep legacy compositions on the same registry. */
export async function withFirestoreTransactionScope<T>(
  db: Firestore,
  transaction: Transaction,
  work: (scope: TransactionScope) => T | Promise<T>,
) {
  const scope: TransactionScope = Object.freeze({ [transactionScopeBrand]: true })
  active.set(scope, { db, transaction })
  try {
    return await work(scope)
  } finally {
    active.delete(scope)
  }
}

/** Only technology adapters may resolve a live scope to native handles. */
export function firestoreTransaction(scope: TransactionScope) {
  const handles = active.get(scope)
  if (!handles) throw new Error('交易範圍已結束')
  return handles
}
