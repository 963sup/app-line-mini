import { createHash } from 'node:crypto'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type {
  Budget,
  BudgetScope,
  BudgetReceipt,
  BudgetStore,
} from '../../../../contexts/finance/contracts/persistence.ts'
import { firestoreTransaction } from '../../../integrations/firebase/admin/firestore/transaction-scope.server.ts'

function key(parts: (string | null)[]) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex')
}

/** Finance owns budget capacity and immutable operation receipts; never writes Points documents. */
export function firestoreBudget(scope: TransactionScope): BudgetStore {
  const { db, transaction } = firestoreTransaction(scope)
  const budgets = db.collection('financeBudgets')
  const receipts = db.collection('financeBudgetReceipts')
  const budgetRef = (target: BudgetScope) =>
    budgets.doc(
      key([target.enterpriseId, target.organizationId ?? null, target.repositoryId ?? null]),
    )
  const receiptRef = (enterpriseId: string, requestId: string) =>
    receipts.doc(key([enterpriseId, requestId]))
  return {
    async read(target) {
      return (await transaction.get(budgetRef(target))).data() as Budget | undefined
    },
    async readReceipt(enterpriseId, requestId) {
      return (await transaction.get(receiptRef(enterpriseId, requestId))).data() as
        BudgetReceipt | undefined
    },
    save(record) {
      transaction.set(budgetRef(record), record)
    },
    createReceipt(enterpriseId, receipt) {
      transaction.create(receiptRef(enterpriseId, receipt.requestId), receipt)
    },
  }
}
