import { enqueuePrivateActivity } from '../operations/repository/line-private-activity.server.ts'
import { receiveRepositoryCheckout } from '../operations/finance/disbursement.server.ts'
import { triggerIssueClosureWorkflow } from '../dependencies/repository/firestore/manual-workflow.server.ts'
import {
  collaborationRoutes,
  repositorySubscriptions as routes,
} from '../../contexts/repository/contracts/index.ts'
import { receiveRepositoryCollaboration } from '../operations/repository/receive-collaboration.server.ts'
import { receiveIssueEdited } from '../operations/repository/receive-issue-edited.server.ts'
import { receiveIssueAssignment } from '../operations/repository/receive-issue-assignment.server.ts'
import { enqueueGroupIssueClosure } from '../operations/repository/line-group-delivery.server.ts'
import {
  recordRepositoryActionAttempt,
  recordRepositoryClosureAction,
  repositoryEvents,
} from '../operations/repository/collaboration.server.ts'
import { applyIssueAchievement } from '../operations/account/collaboration.server.ts'
import type { RepositoryEventSubscription } from '../../contexts/repository/contracts/index.ts'
import type { TransactionScope } from '../../core/transaction/scope.ts'

export const repositoryEventSubscribers: Array<RepositoryEventSubscription<TransactionScope>> = [
  { ...routes.checkout, handle: receiveRepositoryCheckout },
  { ...routes.privateCheckIn, handle: enqueuePrivateActivity },
  { ...routes.privateCheckOut, handle: enqueuePrivateActivity },
  { ...routes.assignment, handle: receiveIssueAssignment },
  { ...routes.mention, handle: receiveIssueEdited },
  ...collaborationRoutes.map((route) => ({
    ...route,
    handle: receiveRepositoryCollaboration,
    page: receiveRepositoryCollaboration,
  })),
  {
    ...routes.achievement,
    handle: applyIssueAchievement,
  },
  {
    ...routes.closure,
    handle: recordRepositoryClosureAction,
    recordAttempt: recordRepositoryActionAttempt,
  },
  {
    ...routes.snapshot,
    handle: triggerIssueClosureWorkflow,
  },
  {
    ...routes.line,
    handle: enqueueGroupIssueClosure,
  },
] satisfies Array<RepositoryEventSubscription<TransactionScope>>

export function repositoryEventBus() {
  return repositoryEvents(repositoryEventSubscribers)
}
