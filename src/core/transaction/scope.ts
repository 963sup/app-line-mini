export const transactionScopeBrand = Symbol('TransactionScope')
export type TransactionScope = { readonly [transactionScopeBrand]: true }
