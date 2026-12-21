import { organizationTimeContract } from '../../../../contexts/operations/contracts/workforce-time-organization-time.contract'
import { attendanceKey, useRepositoryScope } from '../../query/query-repository-scope.model'
import { scopedOperations } from '../../query/query-policy.model'

const time = (subject: string, organizationId: string) =>
  [organizationTimeContract.actions.read.operationId, subject, organizationId] as const
export const workforceKeys = {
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
  activeParticipation: (subject: string) => ['repository.activity.readOwnActive', subject] as const,
  eligibleParticipation: (subject: string) =>
    ['repository.activity.listEligible', subject] as const,
}
/** Both hooks retain the current repository scope and the shared retry policy. */
export const { useView, useCommand } = scopedOperations<
  'activity' | 'participation',
  'activity.record'
>(useRepositoryScope)
