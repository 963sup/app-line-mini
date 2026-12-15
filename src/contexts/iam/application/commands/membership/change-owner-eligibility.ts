import { changeEligibility } from '../../../domain/membership/owner-eligibility.ts'
import type { EligibilityAction } from '../../../domain/membership/owner-eligibility.ts'
import type { ChangeEligibility } from '../../ports/out/membership/change-owner-eligibility.ts'

export type EligibilityCommand = {
  action: EligibilityAction
  accountId: string
  expectedVersion: number
  userId: string
}

export function changeOwnerEligibility(
  subject: string,
  input: EligibilityCommand,
  change: ChangeEligibility,
) {
  const { action, userId } = input
  return change(
    subject,
    input.accountId,
    input.expectedVersion,
    (facts) => changeEligibility(facts, action, userId),
    action === 'add-member' ? userId : undefined,
  )
}
