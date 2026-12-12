import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { IssueEdited } from '../../../contexts/repository/contracts/index.ts'
import { receiveIssueMention } from '../../../contexts/notification/contracts/application.ts'
import {
  readIssueMentionThread,
  saveIssueMentionThread,
} from '../../../infrastructure/persistence/notification/firestore/thread.server.ts'
import { readVisibleIssueSources } from '../repository/collaboration.server.ts'
import { accountUserExists } from '../account/collaboration.server.ts'

/** Compose current source authorization and Notification's personal mention consumer. */
export function receiveIssueEdited(scope: TransactionScope, event: IssueEdited) {
  return receiveIssueMention(scope, event, {
    canRead: async (unit, fact, recipientId) => {
      if (!(await accountUserExists(unit, recipientId))) return false
      const sources = await readVisibleIssueSources(
        unit,
        { byRepository: new Map([[fact.repositoryId, [fact.issueId]]]) },
        recipientId,
      )
      return sources.get(fact.issueId)?.repositoryId === fact.repositoryId
    },
    readThread: readIssueMentionThread,
    saveThread: saveIssueMentionThread,
  })
}
