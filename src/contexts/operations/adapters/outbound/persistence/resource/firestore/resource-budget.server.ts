import { budgetKey } from './resource-budget-key.server.ts'
import { parentBudgetIdentity } from '../../../../../contracts/resource-persistence.api.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { documentIdPage } from '../../../../../../../infrastructure/persistence/firestore/firestore-document-id-page.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type {
  Budget,
  BudgetReceipt,
  BudgetStore,
} from '../../../../../contracts/resource-persistence.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'

/** Finance owns budget capacity and immutable operation receipts; never writes Points documents. */
export function firestoreBudget(scope: TransactionScope): BudgetStore {
  const { db, transaction } = firestoreTransaction(scope)
  const budgets = db.collection('financeBudgets')
  const receipts = db.collection('financeBudgetReceipts')
  const receiptRef = (enterpriseId: string, requestId: string) =>
    receipts.doc(stableTupleKey([enterpriseId, requestId]))
  return {
    async read(identity) {
      return (await transaction.get(budgets.doc(budgetKey(identity)))).data() as Budget | undefined
    },
    async listChildren(parent, after) {
      const source = budgets.where('parentKey', '==', budgetKey(parent))
      const { documents, nextCursor } = await documentIdPage(transaction, source, after)
      return { records: documents.map((doc) => doc.data() as Budget), nextCursor }
    },
    async recentRates(budget) {
      const key = budgetKey(budget)
      const page = await transaction.get(
        receipts.where('rateKey', '==', key).orderBy('budgetVersion', 'desc').limit(10),
      )
      return page.docs.flatMap((doc) => {
        const { actorId, budgetVersion, rateChange } = doc.data() as BudgetReceipt
        return rateChange && budgetKey(rateChange) === key
          ? [{ actorId, budgetVersion, rate: rateChange.rate, changedAt: rateChange.changedAt }]
          : []
      })
    },
    async readReceipt(enterpriseId, requestId) {
      return (await transaction.get(receiptRef(enterpriseId, requestId))).data() as
        | BudgetReceipt
        | undefined
    },
    save(record) {
      const parent = parentBudgetIdentity(record)
      transaction.set(budgets.doc(budgetKey(record)), {
        ...record,
        ...(parent && { parentKey: budgetKey(parent) }),
      })
    },
    createReceipt(enterpriseId, receipt) {
      const change = receipt.rateChange
      transaction.create(receiptRef(enterpriseId, receipt.requestId), {
        ...receipt,
        ...(change && {
          rateKey: budgetKey(change),
        }),
      })
    },
  }
}
