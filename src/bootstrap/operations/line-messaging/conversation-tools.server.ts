import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { createHash } from 'node:crypto'
import {
  manageProjectTask,
  type ProjectTask,
} from '../../../contexts/project/contracts/application.ts'
import {
  manageCalendarEntry,
  type CalendarEntry,
} from '../../../contexts/schedule/contracts/application.ts'
import { manageRestrictedAnnouncement } from '../../../contexts/content/contracts/application.ts'
import {
  conversationClaimId,
  manageExpenseDraft,
} from '../../../contexts/finance/contracts/application.ts'
import {
  confirmedTools,
  type Conversation,
  type Tool,
} from '../../../contexts/conversation/contracts/application.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { projectTaskStore } from '../../../infrastructure/persistence/project/firestore/task.server.ts'
import { calendarEntryStore } from '../../../infrastructure/persistence/schedule/firestore/calendar-entry.server.ts'
import { restrictedAnnouncementStore } from '../../../infrastructure/persistence/content/firestore/restricted-announcement.server.ts'
import { expenseDraftStore } from '../../../infrastructure/persistence/finance/firestore/expense-draft.server.ts'
import { expenseClaimStore } from '../../../infrastructure/persistence/finance/firestore/expense-claim.server.ts'
import {
  readRepositorySummary,
  repositoryFileRevisionExists,
} from '../repository/collaboration.server.ts'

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
  return async (
    row: Tool,
    command:
      | { action: 'read' | 'adopt' | 'complete' | 'cancel' | 'withdraw' }
      | { action: 'change-date'; date: string | null; expectedDate: string | null }
      | { action: 'submit'; evidence: { fileId: string; revisionId: string } },
  ): Promise<
    | { status: 'ok'; item?: Tool['item']; completedAt?: number; expense?: Tool['expense'] }
    | { status: 'not-found' | 'forbidden' | 'invalid' | 'conflict' | 'inactive' }
  > => {
    const { item } = row
    const { action } = command
    if (item.kind === 'attachment') return { status: 'ok' } as const
    if (!repository || record.policy.subject !== subject) return { status: 'forbidden' } as const
    const { ownerId, ownerGeneration, archived, ownerAccess } = repository
    const source = {
      policyId: record.policy.id,
      origin: row.origin,
      id: row.id,
      version: row.version,
    }
    const id = createHash('sha256')
      .update(JSON.stringify([record.policy.id, row.origin, row.id, row.version]))
      .digest('hex')
    const location = { id, ownerId, repositoryId, ownerGeneration, source }
    const access = {
      canManage: ownerAccess?.canManage === true,
      organizationMember: ownerId.startsWith('organization:') && !!ownerAccess,
      archived,
      subject,
    }
    const date = 'date' in item ? item.date : null
    const assignee = 'assignee' in item ? { assigneeLabel: item.assignee } : {}
    const completion = row.completedAt === undefined ? {} : { completedAt: row.completedAt }
    if (item.kind === 'task') {
      if (
        action !== 'read' &&
        action !== 'adopt' &&
        action !== 'complete' &&
        action !== 'change-date'
      )
        return { status: 'invalid' }
      const task: ProjectTask = { id, title: item.title, dueOn: date, ...assignee, ...completion }
      const result = await manageProjectTask(
        action === 'read'
          ? { action }
          : action === 'adopt'
            ? { action, task }
            : action === 'change-date'
              ? { ...command, action: 'set-due-date', task }
              : { action, confirmed: task, now: Date.now() },
        access,
        projectTaskStore(db, tx, location),
      )
      return result.status === 'ok'
        ? ({
            status: 'ok',
            item: {
              ...item,
              title: result.record.title,
              ...(('date' in item || result.record.dueOn) && {
                date: result.record.dueOn ?? null,
                assignee: result.record.assigneeLabel ?? null,
              }),
              ...('assignee' in item && { assignee: result.record.assigneeLabel ?? null }),
            },
            completedAt: result.record.completedAt,
          } as const)
        : result
    }
    if (item.kind === 'event' || item.kind === 'reminder') {
      const entry: CalendarEntry =
        item.kind === 'reminder'
          ? { id, kind: item.kind, title: item.title, date: item.date, ...completion }
          : { id, kind: item.kind, title: item.title, date, ...assignee }
      const result = await manageCalendarEntry(
        action === 'change-date'
          ? { ...command, action: 'reschedule', confirmed: entry }
          : action === 'cancel'
            ? { action, confirmed: entry, now: Date.now() }
            : action === 'complete' && entry.kind === 'reminder'
              ? { action, confirmed: entry, now: Date.now() }
              : action === 'adopt'
                ? { action, entry }
                : { action: 'read' },
        access,
        calendarEntryStore(db, tx, location),
      )
      if (result.status !== 'ok') return result
      const current = result.record
      if (action === 'read' && current.cancelledAt !== undefined) return { status: 'inactive' }
      if (current.kind === 'reminder')
        return {
          status: 'ok',
          item: { kind: current.kind, title: current.title, date: current.date },
          completedAt: current.completedAt,
        } as const
      if ('assignee' in item || current.date === null)
        return {
          status: 'ok',
          item: {
            kind: current.kind,
            title: current.title,
            date: current.date,
            assignee: current.assigneeLabel ?? null,
          },
        }
      return {
        status: 'ok',
        item: { kind: current.kind, title: current.title, date: current.date },
      }
    }
    if (action === 'complete') return { status: 'invalid' } as const
    const facts = { id, title: item.title, sourceSubject: record.policy.subject }
    if (item.kind === 'expense') {
      if (action !== 'read' && action !== 'adopt' && action !== 'submit')
        return { status: 'invalid' }
      const result = await manageExpenseDraft(
        action === 'submit' ? command : { action },
        { ...facts, amount: item.amount, currency: item.currency, state: 'awaiting-evidence' },
        access,
        location,
        expenseDraftStore(db, tx, location),
        expenseClaimStore(db, tx, { ...location, id: conversationClaimId(id) }, ownerGeneration),
        (ref) => repositoryFileRevisionExists(scope, repositoryId, ref.fileId, ref.revisionId),
      )
      if (result.status !== 'ok') return result
      const { title, amount, currency } = result.record
      return {
        status: 'ok',
        item: { kind: item.kind, title, amount, currency },
        expense: { id: conversationClaimId(id), ownerId, state: result.record.state },
      } as const
    }
    if (action !== 'read' && action !== 'adopt' && action !== 'withdraw')
      return { status: 'invalid' }
    const result = await manageRestrictedAnnouncement(
      action === 'withdraw' ? { action, now: Date.now() } : { action },
      facts,
      access,
      restrictedAnnouncementStore(db, tx, location),
    )
    if (result.status !== 'ok') return result
    if (action === 'read' && result.record.withdrawnAt !== undefined) return { status: 'inactive' }
    return { status: 'ok', item: { ...item, title: result.record.title } } as const
  }
}

/** Historical confirmations remain readable without creating resources during queries. */
export async function readConversationToolRows(
  db: Firestore,
  tx: Transaction,
  scope: TransactionScope,
  subject: string,
  record: Conversation,
) {
  const rows = confirmedTools(record)
  if (!rows.length) return rows
  const operate = await conversationToolOperations(db, tx, scope, subject, record)
  const resolved = await Promise.all(
    rows.map(async (row) => {
      const result = await operate(row, { action: 'read' })
      if (result.status === 'not-found') return row
      if (result.status !== 'ok') return undefined
      if (!result.item) return row
      return {
        ...row,
        item: result.item,
        completedAt: result.completedAt,
        expense: result.expense,
      }
    }),
  )
  return resolved.filter((row) => row !== undefined)
}
