const activityActor = (subject: string) => ['repository.activity', subject] as const
const issueActor = (subject: string) => ['repository.issues', subject] as const
const issueScope = (subject: string, ownerId: string) => [...issueActor(subject), ownerId] as const

export const repositoryKeys = {
  list: (subject: string, ownerId: string) => ['repository.list', subject, ownerId] as const,
  access: (subject: string, organizationId: string) =>
    ['repository.access', subject, organizationId] as const,
  activityActor,
  activity: (subject: string, ownerId: string) => [...activityActor(subject), ownerId] as const,
  actions: (subject: string, ownerId: string) => ['repository.actions', subject, ownerId] as const,
  issueScope,
  issueActor,
  issues: (subject: string, ownerId: string, id: string) =>
    [...issueScope(subject, ownerId), id] as const,
}
