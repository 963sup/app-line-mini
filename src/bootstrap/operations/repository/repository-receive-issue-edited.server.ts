import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { IssueEdited } from '../../../contexts/collaboration/contracts/repository-public.api.ts'
import {
  canReceiveIssueMention,
  receiveIssueMention,
} from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import {
  readIssueThread,
  saveIssueThread,
} from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-thread.server.ts'
import { readVisibleIssueSources } from './repository-collaboration.server.ts'
import { accountUserExists } from '../account/account-collaboration.server.ts'

/** Compose current source authorization and Notification's personal mention consumer. */
export function receiveIssueEdited(scope: TransactionScope, event: IssueEdited) {
  return receiveIssueMention(scope, event, {
    canRead: canReceiveIssueMention.bind(undefined, accountUserExists, readVisibleIssueSources),
    readThread: readIssueThread,
    saveThread: saveIssueThread,
  })
}
