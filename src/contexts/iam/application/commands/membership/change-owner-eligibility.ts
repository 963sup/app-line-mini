import type { EligibilityCommand } from '../../ports/in/membership/change-owner-eligibility.ts'
import type { ChangeEligibility } from '../../ports/out/membership/change-owner-eligibility.ts'

/** Preserve the published revoke-owner alias while delegating its only transition to Account. */
export function changeOwnerEligibility(
  subject: string,
  input: EligibilityCommand,
  change: ChangeEligibility,
) {
  return change(subject, {
    ...input,
    action: input.action === 'revoke-owner' ? 'remove' : input.action,
  })
}
