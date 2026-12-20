import { enqueuePrivateActivity } from '../operations/repository/line-private-activity.server.ts'
import { receiveRepositoryCheckout } from '../operations/finance/disbursement.server.ts'
import { triggerIssueClosureWorkflow } from '../dependencies/repository/firestore/manual-workflow.server.ts'
import {
  collaborationRoutes,
  repositorySubscriptions,
} from '../../contexts/collaboration/contracts/repository-public.api.ts'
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
import type { RepositoryEventSubscription } from '../../contexts/collaboration/contracts/repository-public.api.ts'
import type { TransactionScope } from '../../core/transaction/scope.ts'

const repositoryEventSubscribers: Array<RepositoryEventSubscription<TransactionScope>> = [
  { ...repositorySubscriptions.checkout, handle: receiveRepositoryCheckout },
  { ...repositorySubscriptions.privateCheckIn, handle: enqueuePrivateActivity },
  { ...repositorySubscriptions.privateCheckOut, handle: enqueuePrivateActivity },
  { ...repositorySubscriptions.assignment, handle: receiveIssueAssignment },
  { ...repositorySubscriptions.mention, handle: receiveIssueEdited },
  ...collaborationRoutes.map((route) => ({
    ...route,
    handle: receiveRepositoryCollaboration,
    page: receiveRepositoryCollaboration,
  })),
  {
    ...repositorySubscriptions.achievement,
    handle: applyIssueAchievement,
  },
  {
    ...repositorySubscriptions.closure,
    handle: recordRepositoryClosureAction,
    recordAttempt: recordRepositoryActionAttempt,
  },
  {
    ...repositorySubscriptions.snapshot,
    handle: triggerIssueClosureWorkflow,
  },
  {
    ...repositorySubscriptions.line,
    handle: enqueueGroupIssueClosure,
  },
] satisfies Array<RepositoryEventSubscription<TransactionScope>>

export function repositoryEventBus() {
  return repositoryEvents(repositoryEventSubscribers)
}
