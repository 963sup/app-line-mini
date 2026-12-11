import { contentFileRevisionExists } from '../content/file/read-file-reference.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { createHash } from 'node:crypto'
import { manageProjectTask } from '../../../contexts/project/contracts/application.ts'
import { manageCalendarEntry } from '../../../contexts/schedule/contracts/application.ts'
import { manageRestrictedAnnouncement } from '../../../contexts/content/contracts/application.ts'
import {
  conversationClaimId,
  expenseClaimRepositoryAccess,
  manageExpenseDraft,
} from '../../../contexts/finance/contracts/application.ts'
import {
  resolveConversationToolRows,
  operateConfirmedTool,
  type Conversation,
} from '../../../contexts/conversation/contracts/application.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { projectTaskStore } from '../../../infrastructure/persistence/project/firestore/task.server.ts'
import { calendarEntryStore } from '../../../infrastructure/persistence/schedule/firestore/calendar-entry.server.ts'
import { restrictedAnnouncementStore } from '../../../infrastructure/persistence/content/firestore/restricted-announcement.server.ts'
import { expenseDraftStore } from '../../../infrastructure/persistence/finance/firestore/expense-draft.server.ts'
import { expenseClaimStore } from '../../../infrastructure/persistence/finance/firestore/expense-claim.server.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'

/** Each destination receives its own authorized command under the source review's transaction. */
export async function conversationToolOperations(
  db: Firestore,
  tx: Transaction,
  scope: TransactionScope,
  subject: string,
  record: Conversation,
) {
  const repositoryId = record.policy.resource.id
  const repository = await readRepositorySummary(scope, repositoryId, subject)
  return operateConfirmedTool(subject, record, repository, {
    sourceId: (source) =>
      createHash('sha256')
        .update(JSON.stringify([source.policyId, source.origin, source.id, source.version]))
        .digest('hex'),
    now: Date.now,
    task: (command, access, location) =>
      manageProjectTask(command, access, projectTaskStore(db, tx, location)),
    calendar: (command, access, location) =>
      manageCalendarEntry(command, access, calendarEntryStore(db, tx, location)),
    expense: async (command, facts, location) => {
      const claimId = conversationClaimId(location.id)
      const result = await manageExpenseDraft(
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
  db: Firestore,
  tx: Transaction,
  scope: TransactionScope,
  subject: string,
  record: Conversation,
) {
  return resolveConversationToolRows(record, async () => {
    const operate = await conversationToolOperations(db, tx, scope, subject, record)
    return (row) => operate(row, { action: 'read' })
  })
}
