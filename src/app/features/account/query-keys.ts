export const accountManagementScope = (subject: string, accountId: string) =>
  ['account.management', subject, accountId] as const
