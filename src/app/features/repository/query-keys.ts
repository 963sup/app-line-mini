import type { InboxFilter } from '../../../contexts/repository/contracts/client'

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
  insight: (
    subject: string,
    ownerId: string,
    repositoryId: string,
    section: 'community' | 'traffic' | 'dependency' | 'actions',
  ) => ['repository.source-insights', subject, ownerId, repositoryId, section] as const,
  pulse: (subject: string, ownerId: string, repositoryId: string) =>
    ['repository.pulse', subject, ownerId, repositoryId] as const,
  contributors: (subject: string, ownerId: string, repositoryId: string) =>
    ['repository.contributors', subject, ownerId, repositoryId] as const,
  contributions: (scope: { subject: string; profileId: string; year?: number }) =>
    ['repository.contributions', scope] as const,
  issueScope,
  issueActor,
  issues: (subject: string, ownerId: string, id: string) =>
    [...issueScope(subject, ownerId), id] as const,
}

export const browseScope = (subject: string) => ['repository.browse', subject] as const

export const notificationScope = (subject: string) => ['notification.inbox', subject] as const
export const inboxKey = (subject: string, filter: InboxFilter) =>
  [
    ...notificationScope(subject),
    {
      ...filter,
      view: filter.view ?? 'inbox',
      sort: filter.sort ?? 'newest',
      unread: filter.unread || undefined,
    },
  ] as const
export const repositoryWatchKey = (scope: { subject: string; repositoryId: string }) =>
  ['notification.repository-subscription', scope] as const
