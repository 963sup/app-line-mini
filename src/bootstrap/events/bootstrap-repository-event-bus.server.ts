import { enqueuePrivateActivity } from '../operations/workforce/workforce-line-private-activity.server.ts'
import { receiveRepositoryCheckout } from '../operations/finance/finance-disbursement.server.ts'
import { triggerIssueClosureWorkflow } from '../dependencies/repository/firestore/repository-manual-workflow.server.ts'
import {
  collaborationRoutes,
  repositorySubscriptions,
} from '../../contexts/collaboration/contracts/repository-public.api.ts'
import { receiveRepositoryCollaboration } from '../operations/repository/repository-receive-collaboration.server.ts'
import { receiveIssueEdited } from '../operations/repository/repository-receive-issue-edited.server.ts'
import { receiveIssueAssignment } from '../operations/repository/repository-receive-issue-assignment.server.ts'
import { enqueueGroupIssueClosure } from '../operations/line-messaging/line-messaging-line-group-delivery.server.ts'
import {
  recordRepositoryActionAttempt,
  recordRepositoryClosureAction,
} from '../operations/repository/repository-collaboration.server.ts'
import { applyIssueAchievement } from '../operations/account/account-collaboration.server.ts'
import { firestoreEventBus } from '../../infrastructure/messaging/event-bus/repository/event-bus-repository-event-bus.server.ts'
import type { RepositoryEventSubscription } from '../../infrastructure/messaging/event-bus/repository/event-bus-repository-event-bus.server.ts'
import { adminFirestore } from '../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import type { TransactionScope } from '../../core/transaction/transaction-scope.core.ts'

const repositoryEventSubscribers: Array<RepositoryEventSubscription<TransactionScope>> = [
  { name: 'finance-checkout', type: 'activity.checked-out', handle: receiveRepositoryCheckout },
  { name: 'line-private-check-in', type: 'activity.checked-in', handle: enqueuePrivateActivity },
  { name: 'line-private-check-out', type: 'activity.checked-out', handle: enqueuePrivateActivity },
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
]

export function repositoryEventBus() {
  return firestoreEventBus(adminFirestore(), repositoryEventSubscribers)
}
