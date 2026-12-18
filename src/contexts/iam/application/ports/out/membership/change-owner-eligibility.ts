/** The Account service owns roster changes. This port cannot grant or transfer ownership. */
export type ChangeEligibility = (
  subject: string,
  intent: {
    accountId: string
    expectedVersion: number
    action: 'add-member' | 'remove-member' | 'remove'
    userId: string
  },
) => Promise<
  | { status: 'ok'; version: number }
  | { status: 'invalid' | 'forbidden' | 'conflict' | 'last-owner' }
>
