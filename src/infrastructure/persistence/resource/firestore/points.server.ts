import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import type {
  PointsAccount,
  PointsAuthorization,
  PointsProgram,
  PointsStore,
  PointsTransaction,
} from '../../../../contexts/resource/contracts/persistence.ts'

/** Hash structured identity components instead of accepting arbitrary document paths. */
function key(parts: Array<string>) {
  return stableTupleKey(parts)
}

/** All authorization, balance and deduplication reads precede the atomic append. */
export function firestorePoints(scope: TransactionScope, issuerId: string): PointsStore {
  const { db } = firestoreTransaction(scope)
  const programs = db.collection('pointsPrograms')
  const accounts = db.collection('pointsAccounts')
  const transactions = db.collection('pointsTransactions')
  const authorizations = db.collection('pointsAuthorizations')
  const authorizationId = (organizationId: string) => key([issuerId, organizationId])
  const program = programs.doc(key([issuerId]))
  const accountId = (userId: string) => key([issuerId, userId])
  return {
    async readProgram() {
      const { transaction: tx } = firestoreTransaction(scope)
      return (await tx.get(program)).data() as PointsProgram | undefined
    },
    createProgram(value) {
      const { transaction: tx } = firestoreTransaction(scope)
      tx.create(program, value)
    },
    async readAccount(userId) {
      const { transaction: tx } = firestoreTransaction(scope)
      return (await tx.get(accounts.doc(accountId(userId)))).data() as PointsAccount | undefined
    },
    async listTransactions(userId, beforeVersion) {
      const { transaction: tx } = firestoreTransaction(scope)
      // A unique sequence within an account provides stable cursor pagination.
      let query = transactions
        .where('accountId', '==', accountId(userId))
        .orderBy('version', 'desc')
      if (beforeVersion !== undefined) query = query.startAfter(beforeVersion)
      const result = await tx.get(query.limit(51))
      return result.docs.map((doc) => doc.data() as PointsTransaction)
    },
    transactionId(userId, change) {
      firestoreTransaction(scope)
      // The original transaction uniquely identifies a full reversal, independent of retry or actor.
      return change.action === 'reverse'
        ? key([accountId(userId), 'reverse', change.transactionId])
        : key([accountId(userId), 'request', change.requestId])
    },
    async readTransaction(id) {
      const { transaction: tx } = firestoreTransaction(scope)
      return (await tx.get(transactions.doc(id))).data() as PointsTransaction | undefined
    },
    async readAuthorization(organizationId) {
      const { transaction: tx } = firestoreTransaction(scope)
      return (await tx.get(authorizations.doc(authorizationId(organizationId)))).data() as
        | PointsAuthorization
        | undefined
    },
    saveAuthorization(value) {
      const { transaction: tx } = firestoreTransaction(scope)
      tx.set(authorizations.doc(authorizationId(value.organizationId)), value)
    },
    append(account, transaction) {
      const { transaction: tx } = firestoreTransaction(scope)
      const id = accountId(account.userId)
      tx.set(accounts.doc(id), account)
      tx.create(transactions.doc(transaction.id), { ...transaction, accountId: id })
    },
  }
}

/** Discover only the authenticated holder's saved accounts, including historical enterprise wallets. */
export async function listPointWallets(scope: TransactionScope, userId: string) {
  const { db, transaction: tx } = firestoreTransaction(scope)
  const rows = await tx.get(db.collection('pointsAccounts').where('userId', '==', userId))
  return rows.docs.map((doc) => doc.data() as PointsAccount)
}
