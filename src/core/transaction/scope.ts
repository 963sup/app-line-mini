export const transactionScopeBrand = Symbol('TransactionScope')
/** Carries the adapter-managed transaction across ports in a single unit of work. */
export type TransactionScope = { readonly [transactionScopeBrand]: true }
