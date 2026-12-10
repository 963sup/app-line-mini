import { receiveIssueAssignment } from '../operations/notification/receive-issue-assignment.server.ts'
import { enqueueGroupIssueClosure } from '../operations/line-messaging/line-group-notifications.server.ts'
import {
  repositoryEvents,
  recordRepositoryClosureAction,
} from '../operations/repository/collaboration.server.ts'
import { applyIssueAchievement } from '../operations/account/collaboration.server.ts'
import type { RepositoryEventSubscription } from '../../contexts/repository/contracts/index.ts'
import type { TransactionScope } from '../../core/transaction/scope.ts'

export const repositoryEventSubscribers = [
  { name: 'notification-inbox', type: 'issue.assigned', handle: receiveIssueAssignment },
  {
    name: 'account-achievements',
    type: 'issue.closed',
    handle: applyIssueAchievement,
  },
  {
    name: 'repository-actions',
    type: 'issue.closed',
    handle: recordRepositoryClosureAction,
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
