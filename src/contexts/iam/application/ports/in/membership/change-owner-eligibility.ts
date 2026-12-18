/** Versioned eligibility change for one user of the governed account. */
export type EligibilityCommand = {
  action: 'add-member' | 'remove-member' | 'revoke-owner'
  accountId: string
  expectedVersion: number
  userId: string
}
