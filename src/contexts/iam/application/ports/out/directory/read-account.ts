type AccountSummary = { id: string; createdAt: string }
export type AccountAccess = {
  canRead?: (principalId: string, accountId: string) => boolean
  find: (accountId: string) => Promise<AccountSummary | null>
}
