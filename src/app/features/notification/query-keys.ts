export const notificationScope = (subject: string) => ['notification.inbox', subject] as const
export const repositoryWatchKey = (scope: { subject: string; repositoryId: string }) =>
  ['notification.repository-subscription', scope] as const
