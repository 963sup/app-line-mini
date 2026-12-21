import { organizationTimeContract } from '../../../../contexts/operations/contracts/workforce-time-organization-time.contract'
import { attendanceKey, useRepositoryScope } from '../../query/query-repository-scope.model'
import { scopedOperations } from '../../query/query-policy.model'

/** Both attendance commands and the active-session view invalidate the same viewer key. */
const activeParticipationKey = (subject: string) =>
  ['repository.activity.readOwnActive', subject] as const
const time = (subject: string, organizationId: string) =>
  [organizationTimeContract.actions.read.operationId, subject, organizationId] as const
export const workforceKeys = {
  activity: attendanceKey,
  /** The reader stays bound to the key even when a manager filters by another member. */
  activityScope(subject: string, ownerId: string, repositoryId: string) {
    return {
      prefix: [...attendanceKey(subject, ownerId), repositoryId] as const,
      data: { expectedSubject: subject, ownerId, repositoryId },
    }
  },
  time,
  /** Reconcile the requesting viewer's projections across all repositories of this organization. */
  timeViews({
    expectedSubject,
    organizationId,
  }: {
    expectedSubject: string
    organizationId: string
  }) {
    return [
      time(expectedSubject, organizationId),
      attendanceKey(expectedSubject, organizationId),
    ] as const
  },
  activeParticipation: activeParticipationKey,
  eligibleParticipation: (subject: string) =>
    ['repository.activity.listEligible', subject] as const,
}
const operations = scopedOperations<'activity' | 'participation', 'activity.record'>(
  useRepositoryScope,
)
export function useWorkforce() {
  return { sources: workforceKeys, useView: operations.useView, useCommand: operations.useCommand }
}
