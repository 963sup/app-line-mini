import type { ChangeEligibility } from '../ports/out/change-owner-eligibility.ts'

export type EligibilityCommand = { action: 'add-member' | 'remove-member' | 'revoke-owner'; accountId: string; expectedVersion: number; userId: string }

export function execute(subject: string, input: EligibilityCommand, change: ChangeEligibility) {
  const { action, userId } = input
  return change(subject, input.accountId, input.expectedVersion, facts => {
    if (action === 'add-member') return { ...facts, members: [...new Set([...facts.members, userId])] }
    const directOwners = facts.directOwners.filter(id => id !== userId)
    return { directOwners, members: action === 'remove-member' ? facts.members.filter(id => id !== userId) : facts.members }
  }, action === 'add-member' ? userId : undefined)
}
