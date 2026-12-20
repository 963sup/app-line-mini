import type { ExpenseClaim } from '../../contracts/resource-public.api.ts'

/** Both operations participate in the transaction that reads the current source authorization. */
export interface ExpenseClaimStore {
  /** Null blocks an existing record with a different identity or ownership generation. */
  read: () => Promise<ExpenseClaim | null | undefined>
  save: (record: ExpenseClaim) => void
}
