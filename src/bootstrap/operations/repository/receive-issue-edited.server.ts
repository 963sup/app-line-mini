import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { IssueEdited } from '../../../contexts/collaboration/repository/contracts/index.ts'
import {
  canReceiveIssueMention,
  receiveIssueMention,
} from '../../../contexts/collaboration/repository/contracts/application.ts'
import {
  readIssueThread,
  saveIssueThread,
} from '../../../infrastructure/persistence/repository/firestore/thread.server.ts'
import { readVisibleIssueSources } from './collaboration.server.ts'
import { accountUserExists } from '../account/collaboration.server.ts'

/** Compose current source authorization and Notification's personal mention consumer. */
export function receiveIssueEdited(scope: TransactionScope, event: IssueEdited) {
  return receiveIssueMention(scope, event, {
    canRead: canReceiveIssueMention.bind(undefined, accountUserExists, readVisibleIssueSources),
    readThread: readIssueThread,
    saveThread: saveIssueThread,
  })
}
