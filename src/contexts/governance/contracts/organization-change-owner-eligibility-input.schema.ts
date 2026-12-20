import { ownershipTarget, versionedUser } from './organization-ownership-input.schema.ts'
/** Versioned eligibility change for one user of the governed account. */
export type EligibilityCommand = {
  action: 'add-member' | 'remove-member'
  accountId: string
  expectedVersion: number
  userId: string
}

export function parseChangeOwnerEligibilityInput(value: unknown): EligibilityCommand {
  const { data, accountId } = ownershipTarget(value)
  const action = data.action
  if (action !== 'add-member' && action !== 'remove-member') throw new Error('未知的資格操作')
  return { action, accountId, ...versionedUser(data) }
}
