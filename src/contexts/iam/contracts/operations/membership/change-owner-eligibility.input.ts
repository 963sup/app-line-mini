import { ownershipTarget, versionedUser } from '../../../../account/contracts/index.ts'
import type { EligibilityCommand } from '../../../application/commands/membership/change-owner-eligibility.ts'

export function parseChangeOwnerEligibilityInput(value: unknown): EligibilityCommand {
  const { data, accountId } = ownershipTarget(value)
  const action = data.action
  if (action !== 'add-member' && action !== 'remove-member' && action !== 'revoke-owner')
    throw new Error('未知的資格操作')
  return { action, accountId, ...versionedUser(data) }
}
