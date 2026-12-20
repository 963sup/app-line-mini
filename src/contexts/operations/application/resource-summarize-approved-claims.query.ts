import { summarizeApprovedExpenseClaims } from '../contracts/resource-public.api.ts'
import type { ExpenseClaim, ExpenseClaimReference } from '../contracts/resource-public.api.ts'

/** Aggregate only currently readable approved claims, keeping each original currency separate. */
export async function summarizeApprovedClaims(
  references: ReadonlyArray<ExpenseClaimReference>,
  read: (reference: ExpenseClaimReference) => Promise<ExpenseClaim | undefined>,
) {
  const unique = new Map(
    references.map((reference) => [
      JSON.stringify([reference.ownerId, reference.repositoryId, reference.id]),
      reference,
    ]),
  )
  const records = await Promise.all(
    [...unique.values()].map(async (ref) => {
      const record = await read(ref)
      return record?.id === ref.id ? record : undefined
    }),
  )
  return summarizeApprovedExpenseClaims(records)
}
