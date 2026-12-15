export const membersScope = (subject: string, accountId: string) =>
  ['iam.members', subject, accountId] as const

export const invitationScope = (subject: string) => ['iam.invitations', subject] as const
