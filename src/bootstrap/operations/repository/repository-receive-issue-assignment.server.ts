/** @publicServerContract */
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { IssueAssigned } from '../../../contexts/collaboration/contracts/repository-public.api.ts'
import { readWatch } from '../../../contexts/communication/adapters/outbound/persistence/notification/firestore/notification-subscription.server.ts'
import { receiveIssueAssignment as receive } from '../../../contexts/communication/contracts/notification-application.api.ts'
import {
  readNotificationThread,
  saveNotificationThread,
} from '../../../contexts/communication/adapters/outbound/persistence/notification/firestore/notification-thread.server.ts'
import { accountUserExists } from '../account/account-collaboration.server.ts'
import { findIssueAssignment, readVisibleIssueSource } from './repository-collaboration.server.ts'

/** Bind the inbox subscriber to the event consumer's existing transaction. */
export function receiveIssueAssignment(scope: TransactionScope, event: IssueAssigned) {
  return receive(scope, event, {
    findIssueAssignment,
    accountUserExists,
    readWatch,
    readVisibleIssueSource,
    readThread: readNotificationThread,
    saveThread: saveNotificationThread,
  })
}
