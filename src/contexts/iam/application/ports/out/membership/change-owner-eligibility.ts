import type { Eligibility } from '../../../../domain/membership/owner-eligibility.ts'

export type ChangeEligibility = (
  subject: string,
  accountId: string,
  version: number,
  update: (facts: Eligibility) => Eligibility,
  userToVerify?: string,
) => Promise<
  | { status: 'ok'; version: number }
  | { status: 'invalid' | 'forbidden' | 'conflict' | 'last-owner' }
>
