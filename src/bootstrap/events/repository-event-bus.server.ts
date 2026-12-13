import { triggerIssueClosureWorkflow } from '../dependencies/repository/firestore/manual-workflow.server.ts'
import { collaborationRoutes } from './repository-collaboration-routes.ts'
import { receiveRepositoryCollaboration } from '../operations/notification/receive-collaboration.server.ts'
import { receiveIssueEdited } from '../operations/notification/receive-issue-edited.server.ts'
import { receiveIssueAssignment } from '../operations/notification/receive-issue-assignment.server.ts'
import { enqueueGroupIssueClosure } from '../operations/notification/line-group-delivery.server.ts'
import {
  repositoryEvents,
  recordRepositoryClosureAction,
  recordRepositoryActionAttempt,
} from '../operations/repository/collaboration.server.ts'
import { applyIssueAchievement } from '../operations/account/collaboration.server.ts'
import type { RepositoryEventSubscription } from '../../contexts/repository/contracts/index.ts'
import type { TransactionScope } from '../../core/transaction/scope.ts'

export const repositoryEventSubscribers: RepositoryEventSubscription<TransactionScope>[] = [
  { name: 'notification-inbox', type: 'issue.assigned', handle: receiveIssueAssignment },
  { name: 'notification-issue-mention', type: 'issue.edited', handle: receiveIssueEdited },
  ...collaborationRoutes.map((route) => ({
    ...route,
    handle: receiveRepositoryCollaboration,
    page: receiveRepositoryCollaboration,
  })),
  {
    name: 'account-achievements',
    type: 'issue.closed',
    handle: applyIssueAchievement,
  },
  {
    name: 'repository-actions',
    type: 'issue.closed',
    handle: recordRepositoryClosureAction,
    recordAttempt: recordRepositoryActionAttempt,
  },
  {
    name: 'repository-snapshot-trigger',
    type: 'issue.closed',
    handle: triggerIssueClosureWorkflow,
  },
  {
    name: 'line-group-notification',
    type: 'issue.closed',
    handle: enqueueGroupIssueClosure,
  },
] satisfies RepositoryEventSubscription<TransactionScope>[]

export function repositoryEventBus() {
  return repositoryEvents(repositoryEventSubscribers)
}
