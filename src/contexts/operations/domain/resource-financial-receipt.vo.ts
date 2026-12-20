export type FinancialTransactionRef = Readonly<{
  enterpriseId: string
  organizationId?: string
  userId: string
  financeIntentId: string
  transactionId: string
}>
export type FinancialReceipt = Readonly<{
  id: string
  delta: number
  type: 'grant' | 'deduct' | 'reverse'
  reversalOf?: string
}>

/** Points must authorize and verify issuer and holder before projecting a named entry. */
export function financialReceipt(
  target: FinancialTransactionRef,
  row: FinancialReceipt & { sourceOrganizationId?: string; financeIntentId?: string },
): FinancialReceipt | undefined {
  if (
    row.id !== target.transactionId ||
    row.sourceOrganizationId !== target.organizationId ||
    row.financeIntentId !== target.financeIntentId
  )
    return
  return { id: row.id, delta: row.delta, type: row.type, reversalOf: row.reversalOf }
}

export function isPositivePoints(value: number | null | undefined): value is number {
  return value != null && Number.isSafeInteger(value) && value > 0
}

export function matchesGrant(receipt: FinancialReceipt, id: string, amount: number) {
  return (
    receipt.id === id &&
    receipt.type === 'grant' &&
    receipt.delta === amount &&
    isPositivePoints(amount)
  )
}

export function matchesReversal(receipt: FinancialReceipt, id: string, grant: FinancialReceipt) {
  return (
    id !== grant.id &&
    receipt.id === id &&
    receipt.type === 'reverse' &&
    receipt.delta === -grant.delta &&
    receipt.reversalOf === grant.id &&
    grant.type === 'grant' &&
    isPositivePoints(grant.delta)
  )
}
