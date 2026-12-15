import type { ExpenseClaim } from '../../../../domain/expense-claim/expense-claim.ts'

/** Both operations participate in the transaction that reads the current source authorization. */
export interface ExpenseClaimStore {
  /** Null means this ID belongs to an earlier repository ownership generation. */
  read: () => Promise<ExpenseClaim | null | undefined>
  save: (record: ExpenseClaim) => void
}
