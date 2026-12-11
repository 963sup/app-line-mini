import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  PointsStore,
  PointsAccount,
  PointsProgram,
  PointsTransaction,
} from '../../../../contexts/points/contracts/persistence.ts'

/** Hash structured identity components instead of accepting arbitrary document paths. */
function key(parts: string[]) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex')
}

/** All authorization, balance and deduplication reads precede the atomic append. */
export function firestorePoints(
  db: Firestore,
  tx: Transaction,
  organizationId: string,
): PointsStore {
  const programs = db.collection('pointsPrograms')
  const accounts = db.collection('pointsAccounts')
  const transactions = db.collection('pointsTransactions')
  const program = programs.doc(key([organizationId]))
  const accountId = (userId: string) => key([organizationId, userId])
  return {
    async readProgram() {
      return (await tx.get(program)).data() as PointsProgram | undefined
    },
    createProgram(value) {
      tx.create(program, value)
    },
    async readAccount(userId) {
      return (await tx.get(accounts.doc(accountId(userId)))).data() as PointsAccount | undefined
    },
    async listTransactions(userId, beforeVersion) {
      // A unique sequence within an account provides stable cursor pagination.
      let query = transactions
        .where('accountId', '==', accountId(userId))
        .orderBy('version', 'desc')
      if (beforeVersion !== undefined) query = query.startAfter(beforeVersion)
      const result = await tx.get(query.limit(51))
      return result.docs.map((doc) => doc.data() as PointsTransaction)
    },
    transactionId(userId, change) {
      // The original transaction uniquely identifies a full reversal, independent of retry or actor.
      return change.action === 'reverse'
        ? key([accountId(userId), 'reverse', change.transactionId])
        : key([accountId(userId), 'request', change.requestId])
    },
    async readTransaction(id) {
      return (await tx.get(transactions.doc(id))).data() as PointsTransaction | undefined
    },
    append(account, transaction) {
      const id = accountId(account.userId)
      tx.set(accounts.doc(id), account)
      tx.create(transactions.doc(transaction.id), { ...transaction, accountId: id })
    },
  }
}
