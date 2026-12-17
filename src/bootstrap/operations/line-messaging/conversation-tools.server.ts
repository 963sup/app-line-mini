import { contentFileRevisionExists } from '../content/file/read-file-reference.server.ts'
import { firestoreTransaction } from '../../../infrastructure/index.server.ts'
import { stableTupleKey } from '../../../infrastructure/persistence/firestore/stable-tuple-key.server.ts'
import { manageProjectTask } from '../../../contexts/project/contracts/application.ts'
import {
  conversationClaimId,
  expenseClaimRepositoryAccess,
  manageConversationExpense,
} from '../../../contexts/resource/contracts/application.ts'
import {
  manageCalendarEntry,
  manageRestrictedAnnouncement,
  operateConfirmedTool,
  resolveConversationToolRows,
} from '../../../contexts/repository/contracts/application.ts'
import type { Conversation } from '../../../contexts/repository/contracts/application.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { projectTaskStore } from '../../../infrastructure/persistence/project/firestore/task.server.ts'
import { calendarEntryStore } from '../../../infrastructure/persistence/repository/firestore/calendar-entry.server.ts'
import { restrictedAnnouncementStore } from '../../../infrastructure/persistence/repository/firestore/restricted-announcement.server.ts'
import { expenseDraftStore } from '../../../infrastructure/persistence/resource/firestore/expense-draft.server.ts'
import { expenseClaimStore } from '../../../infrastructure/persistence/resource/firestore/expense-claim.server.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'

/** Each destination receives its own authorized command under the source review's transaction. */
export async function conversationToolOperations(
  scope: TransactionScope,
  subject: string,
  record: Conversation,
) {
  const { db, transaction: tx } = firestoreTransaction(scope)
  const repositoryId = record.policy.resource.id
  const repository = await readRepositorySummary(scope, repositoryId, subject)
  return operateConfirmedTool(subject, record, repository, {
    sourceId: (source) =>
      stableTupleKey([source.policyId, source.origin, source.id, source.version]),
    now: Date.now,
    task: (command, access, location) =>
      manageProjectTask(command, access, projectTaskStore(db, tx, location)),
    calendar: (command, access, location) =>
      manageCalendarEntry(command, access, calendarEntryStore(db, tx, location)),
    expense: async (command, facts, location) => {
      const claimId = conversationClaimId(location.id)
      const result = await manageConversationExpense(
        command,
        facts,
        expenseClaimRepositoryAccess(repository!, subject),
        location,
        expenseDraftStore(db, tx, location),
        expenseClaimStore(db, tx, { ...location, id: claimId }, location.ownerGeneration),
        (ref) => contentFileRevisionExists(scope, repositoryId, ref.fileId, ref.revisionId),
      )
      return result.status === 'ok' ? { ...result, claimId } : result
    },
    announcement: (command, facts, access, location) =>
      manageRestrictedAnnouncement(
        command,
        facts,
        access,
        restrictedAnnouncementStore(db, tx, location),
      ),
  })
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
