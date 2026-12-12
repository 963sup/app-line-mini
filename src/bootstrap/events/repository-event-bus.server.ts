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

export const repositoryEventSubscribers = [
  { name: 'notification-inbox', type: 'issue.assigned', handle: receiveIssueAssignment },
  { name: 'notification-issue-mention', type: 'issue.edited', handle: receiveIssueEdited },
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
    name: 'line-group-notification',
    type: 'issue.closed',
    handle: enqueueGroupIssueClosure,
  },
] satisfies RepositoryEventSubscription<TransactionScope>[]

export function repositoryEventBus() {
  return repositoryEvents(repositoryEventSubscribers)
}
