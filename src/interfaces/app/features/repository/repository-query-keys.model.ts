import { activeParticipationKey } from '../../query/query-active-participation.model'
import type { QueryFilters } from '@tanstack/react-query'
import type { InboxFilter } from '../../../../contexts/collaboration/contracts/repository-client.api'
import type { NoticeState } from '../../../../contexts/communication/contracts/notification-client.api'
import type { readSourceInsightsContract } from '../../../../contexts/collaboration/contracts/repository-insights-read-source-insights.contract'

/** Only source projections have cache keys. Navigation-only tabs are excluded. */
export type SourceInsightSection = keyof typeof readSourceInsightsContract.actions

const issueActor = (subject: string) => ['repository.issues', subject] as const
const issueScope = (subject: string, ownerId: string) => [...issueActor(subject), ownerId] as const

const issues = (subject: string, ownerId: string, id: string) =>
  [...issueScope(subject, ownerId), id] as const

// One refresh prefix per viewer. Result kinds cannot occupy a resource ID slot.
const stars = (subject: string) => ['repository.read-stars', subject] as const
const contributorViews = (subject: string, repositoryId: string) =>
  ['repository.contributors', subject, repositoryId] as const
const insightScope = (subject: string) => ['repository.source-insights', subject] as const

export const repositoryKeys = {
  stars,
  starResult: (subject: string, kind: 'summary' | 'profile' | 'popular' | 'rows', id: string) =>
    [...stars(subject), kind, id] as const,
  starLists: (subject: string) => [...stars(subject), 'lists'] as const,
  list(subject: string, ownerId: string, teamId?: string, repositoryId?: string) {
    const scope = ['repository.list', subject, ownerId] as const
    if (repositoryId) return [...scope, { repositoryId, teamId }] as const
    return teamId ? ([...scope, teamId] as const) : scope
  },
  access: (subject: string, organizationId: string) =>
    ['repository.access', subject, organizationId] as const,
  activity: (subject: string, ownerId: string) =>
    ['repository.activity', subject, ownerId] as const,
  activeParticipation: activeParticipationKey,
  eligibleParticipation: (subject: string) =>
    ['repository.activity.listEligible', subject] as const,
  actions: (subject: string, ownerId: string) => ['repository.actions', subject, ownerId] as const,
  insightScope,
  insight: (
    subject: string,
    ownerId: string,
    repositoryId: string,
    section: SourceInsightSection,
  ) => [...insightScope(subject), ownerId, repositoryId, section] as const,
  pulse: (subject: string, ownerId: string, repositoryId: string) =>
    ['repository.pulse', subject, ownerId, repositoryId] as const,
  contributorViews,
  contributors: (subject: string, ownerId: string, repositoryId: string) =>
    [...contributorViews(subject, repositoryId), ownerId] as const,
  contributions: (scope: { subject: string; profileId: string; year?: number }) =>
    ['repository.contributions', scope] as const,
  issueScope,
  issues,
  templates: (subject: string) => ['repository.issue-templates', subject] as const,
  issueView: (subject: string, ownerId: string, repositoryId: string, number?: number) =>
    [...issues(subject, ownerId, repositoryId), number ?? null] as const,
  discussions: (subject: string, repositoryId: string, number?: number) =>
    ['repository.discussions', subject, repositoryId, number ?? null] as const,
}

/** The relation endpoints give repository IDs, not owners. Only match this viewer's Issue views. */
export function issueViewFilter(
  subject: string,
  repositoryIds: ReadonlyArray<string>,
): QueryFilters {
  return {
    queryKey: issueActor(subject),
    predicate: ({ queryKey }) => {
      const [, , , repositoryId] = queryKey
      return typeof repositoryId === 'string' && repositoryIds.includes(repositoryId)
    },
  }
}

export const browseScope = (subject: string) => ['repository.browse', subject] as const

export const notificationScope = (subject: string) => ['notification.inbox', subject] as const
type WatchScope = { subject: string; repositoryId: string }
export const repositoryWatchKey = (scope: WatchScope) =>
  ['notification.repository-subscription', scope] as const

/** Watch changes affect future delivery policy, not existing resource threads.
 * An uncertain settlement still rechecks the viewer's notification eligibility. */
export const watchViews = (scope: WatchScope, uncertain = false) =>
  [
    uncertain
      ? notificationScope(scope.subject)
      : [...notificationScope(scope.subject), { overview: 'watching' }],
    repositoryWatchKey(scope),
    contributorViews(scope.subject, scope.repositoryId),
  ] as const

/** All detail views expose Thread flags. Only membership-changing flags alter
 * the corresponding exact count. With no confirmed field, recheck all views. */
export function noticeViews(subject: string, field?: NoticeState['field']): QueryFilters {
  return {
    queryKey: notificationScope(subject),
    predicate: ({ queryKey }) => {
      if (field === undefined) return true
      const request = queryKey[2] as InboxFilter | undefined
      if (!request?.overview) return true
      return (
        (request.overview === 'repositories' && field === 'done') ||
        (request.overview === 'subscriptions' && field === 'subscribed')
      )
    },
  }
}
