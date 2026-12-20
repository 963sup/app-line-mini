import { lazy } from 'react'

/** Load the interactive workspace only for a chosen finance scope. */
export const DisbursementOperations = lazy(async () => ({
  default: (await import('./finance-disbursement-operations.view')).DisbursementOperations,
}))
/** Read and reconcile the holder's receipts without mounting review controls. */
export const PersonalFinancialHistory = lazy(async () => ({
  default: (await import('./finance-personal-history.view')).PersonalFinancialHistory,
}))
/** Share the personal checkout projection across Activity, Inbox and Points. */
export const CheckoutUpdates = lazy(async () => ({
  default: (await import('./finance-checkout-updates.view')).CheckoutUpdates,
}))
