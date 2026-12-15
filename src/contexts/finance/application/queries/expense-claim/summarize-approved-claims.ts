import type {
  ExpenseClaim,
  ExpenseClaimReference,
} from '../../../domain/expense-claim/expense-claim.ts'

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
  const records = await Promise.all([...unique.values()].map(read))
  const totals = new Map<ExpenseClaim['currency'], { count: number; amount: bigint }>()
  for (const record of records) {
    if (record?.state !== 'approved') continue
    const total = totals.get(record.currency) ?? { count: 0, amount: 0n }
    totals.set(record.currency, {
      count: total.count + 1,
      amount: total.amount + BigInt(record.amount),
    })
  }
  return [...totals.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([currency, { count, amount }]) => ({
      currency,
      count,
      minorUnits: amount.toString(),
    }))
}
