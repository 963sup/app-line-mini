import { contentFileRevisionExists } from '../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts'
import { stableTupleKey } from '../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { manageProjectTask } from '../../../contexts/collaboration/contracts/project-application.api.ts'
import { manageRestrictedAnnouncement } from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import { applyConversationClaim } from '../../../contexts/operations/contracts/resource-application.api.ts'
import {
  manageCalendarEntry,
  operateConfirmedTool,
  resolveConversationToolRows,
} from '../../../contexts/communication/contracts/channel-application.api.ts'
import type { Conversation } from '../../../contexts/communication/contracts/channel-application.api.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { directTaskOperations } from '../../../contexts/collaboration/adapters/outbound/persistence/project/firestore/project-task.server.ts'
import { calendarEntryStore } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-calendar-entry.server.ts'
import { restrictedAnnouncementStore } from '../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-restricted-announcement.server.ts'
import { expenseDraftStore } from '../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-expense-draft.server.ts'
import { expenseClaimStore } from '../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-expense-claim.server.ts'
import { readRepositorySummary } from '../repository/repository-collaboration.server.ts'

/** Each destination receives its own authorized command under the source review's transaction. */
export function conversationToolOperations(
  scope: TransactionScope,
  subject: string,
  record: Conversation,
) {
  const repositoryId = record.policy.resource.id
  const repository = () => readRepositorySummary(scope, repositoryId, subject)
  return Promise.resolve(
    operateConfirmedTool(subject, record, repository, {
      sourceId: (source) =>
        stableTupleKey([source.policyId, source.origin, source.id, source.version]),
      now: Date.now,
      task: (command, access, location) =>
        manageProjectTask(command, access, directTaskOperations(scope).repositoryStore(location)),
      calendar: (command, access, location) =>
        manageCalendarEntry(command, access, calendarEntryStore(scope, location)),
      expense: (command, facts, location, source) =>
        applyConversationClaim(command, facts, location, subject, source, {
          draft: expenseDraftStore(scope, location),
          claim: (id) => expenseClaimStore(scope, { ...location, id }, location.ownerGeneration),
          evidence: (ref) =>
            contentFileRevisionExists(scope, repositoryId, ref.fileId, ref.revisionId),
        }),
      announcement: (command, facts, access, location) =>
        manageRestrictedAnnouncement(
          command,
          facts,
          access,
          restrictedAnnouncementStore(scope, location),
        ),
    }),
  )
}

export function readConversationToolRows(
  scope: TransactionScope,
  subject: string,
  record: Conversation,
) {
  return resolveConversationToolRows(record, async () => {
    const operate = await conversationToolOperations(scope, subject, record)
    return (row) => operate(row, { action: 'read' })
  })
}
