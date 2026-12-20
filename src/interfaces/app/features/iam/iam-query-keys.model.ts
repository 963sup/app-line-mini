export const membersScope = (subject: string, accountId: string) =>
  ['iam.members', subject, accountId] as const

export const invitationScope = (subject: string) => ['iam.invitations', subject] as const

/** Scope invitation previews to the current viewer before adding a token. */
export const summaryInvitationScope = (subject: string) =>
  ['repository-summary-invitation', subject] as const
