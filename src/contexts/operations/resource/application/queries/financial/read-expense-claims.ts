import {
  expenseClaimAccess,
  readExpenseClaim,
} from '../../services/financial/expense-claim-access.ts'
import type { ExpenseClaimAccess } from '../../services/financial/expense-claim-access.ts'
import type { ExpenseClaim } from '../../../contracts/index.ts'

export async function readExpenseClaims(
  access: ExpenseClaimAccess,
  list: () => Promise<{ records: Array<ExpenseClaim>; nextCursor: string | null }>,
  evidenceExists: (reference: ExpenseClaim['evidence']) => Promise<boolean>,
) {
  const eligibility = expenseClaimAccess(access)
  if (!eligibility.canRead) return { status: 'forbidden' } as const
  const page = await list()
  const rows = await Promise.all(
    page.records.map(async (row) => {
      const readable = await readExpenseClaim(row, access, evidenceExists)
      if (!readable) return
      return {
        id: row.id,
        title: row.description,
        version: row.version,
        expense: {
          amount: row.amount,
          currency: row.currency,
          state: row.state,
          canReview: readable.canReview,
        },
      }
    }),
  )
  return {
    status: 'ok',
    rows: rows.filter((row) => row !== undefined),
    nextCursor: page.nextCursor,
    canWrite: eligibility.canWrite,
  } as const
}

export type ExpenseClaimRow = Extract<
  Awaited<ReturnType<typeof readExpenseClaims>>,
  { status: 'ok' }
>['rows'][number]
