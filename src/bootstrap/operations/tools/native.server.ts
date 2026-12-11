import { contentFileRevisionExists } from '../content/file/read-file-reference.server.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import {
  manageProjectTask,
  projectTaskAccess,
} from '../../../contexts/project/contracts/application.ts'
import {
  calendarEntryAccess,
  createCalendarEntry,
  isCurrentCalendarEntry,
  manageCalendarEntry,
} from '../../../contexts/schedule/contracts/application.ts'
import {
  canWriteAnnouncement,
  isPublishedAnnouncement,
  manageAnnouncement,
} from '../../../contexts/content/contracts/application.ts'
import {
  expenseClaimAccess,
  expenseClaimRepositoryAccess,
  manageExpenseClaim,
  readExpenseClaim,
  submitExpenseClaim,
} from '../../../contexts/finance/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  projectTaskStore,
  listNativeTasks,
  listUserTasks,
  userTaskStore,
} from '../../../infrastructure/persistence/project/firestore/task.server.ts'
import {
  calendarEntryStore,
  listNativeCalendarEntries,
} from '../../../infrastructure/persistence/schedule/firestore/calendar-entry.server.ts'
import {
  announcementStore,
  listNativeAnnouncements,
} from '../../../infrastructure/persistence/content/firestore/announcement.server.ts'
import {
  expenseClaimStore,
  listExpenseClaims,
} from '../../../infrastructure/persistence/finance/firestore/expense-claim.server.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'
import { readResourceOwnerAccess } from '../iam/resource-owner-access.server.ts'
import type { NativeToolsInput } from './native-input.ts'

export type NativeToolRow = {
  id: string
  title: string
  date?: string | null
  completed?: boolean
  body?: string
  publishedAt?: number
  version?: number
  expense?: {
    amount: number
    currency: 'TWD' | 'USD' | 'JPY'
    state: 'pending' | 'approved' | 'rejected'
    canReview: boolean
  }
}

/** Gather only current-scope resources; each mutation uses its destination's own transition. */
export function nativeTools(
  { subject }: Principal,
  input: NativeToolsInput,
  db = adminFirestore(),
) {
  if (!matchesRequiredSubject(subject, input.subject))
    return Promise.resolve({ status: 'forbidden' } as const)
  const { action, kind, ownerId, repositoryId } = input
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (txScope) => {
      if (repositoryId === undefined) {
        if (kind !== 'task' || ownerId !== subject) return { status: 'not-found' } as const
        const ownerAccess = await readResourceOwnerAccess(subject, ownerId, txScope)
        if (!ownerAccess?.canManage) return { status: 'forbidden' } as const
        const access = { canManage: ownerAccess.canManage, archived: false }
        if (action === 'list') {
          const page = await listUserTasks(db, tx, ownerId, input.cursor)
          return {
            status: 'ok',
            rows: page.records.map((row): NativeToolRow => ({
              id: row.id,
              title: row.title,
              date: row.dueOn ?? null,
              completed: row.completedAt !== undefined,
            })),
            nextCursor: page.nextCursor,
            canWrite: true,
          } as const
        }
        const store = userTaskStore(db, tx, ownerId, input.id)
        if (action === 'create')
          return {
            status: (
              await manageProjectTask(
                { action, task: { id: input.id, title: input.title, dueOn: input.date } },
                access,
                store,
              )
            ).status,
          }
        if (action === 'edit' || action === 'reopen')
          return { status: (await manageProjectTask(input, access, store)).status }
        if (action === 'complete' || action === 'delete')
          return {
            status: (await manageProjectTask({ action, now: Date.now() }, access, store)).status,
          }
        return { status: 'invalid' } as const
      }
      const repository = await readRepositorySummary(txScope, repositoryId, subject)
      if (!repository || repository.ownerId !== ownerId) return { status: 'not-found' } as const
      const access = {
        canManage: repository.ownerAccess?.canManage === true,
        archived: repository.archived,
      }
      const expenseAccess = expenseClaimRepositoryAccess(repository, subject)
      const scope = { ownerId, repositoryId, ownerGeneration: repository.ownerGeneration }
      const checkReceipt = (ref: { fileId: string; revisionId: string }) =>
        contentFileRevisionExists(txScope, repositoryId, ref.fileId, ref.revisionId)
      const eligibility = {
        task: projectTaskAccess,
        event: calendarEntryAccess,
        reminder: calendarEntryAccess,
        announcement: () => ({ canRead: true, canWrite: canWriteAnnouncement(access) }),
        expense: () => expenseClaimAccess(expenseAccess),
      }[kind](access)
      if (!eligibility.canRead) return { status: 'forbidden' } as const
      if (action === 'list') {
        function page(rows: NativeToolRow[], nextCursor: string | null) {
          return {
            status: 'ok',
            rows,
            nextCursor,
            canWrite: eligibility.canWrite,
          } as const
        }
        if (kind === 'task') {
          const result = await listNativeTasks(db, tx, scope, input.cursor)
          return page(
            result.records.map((row) => ({
              id: row.id,
              title: row.title,
              date: row.dueOn ?? null,
              completed: row.completedAt !== undefined,
            })),
            result.nextCursor,
          )
        }
        if (kind === 'event' || kind === 'reminder') {
          const result = await listNativeCalendarEntries(db, tx, scope, input.cursor)
          return page(
            result.records.flatMap((row) =>
              isCurrentCalendarEntry(row, kind)
                ? [
                    {
                      id: row.id,
                      title: row.title,
                      date: row.date,
                      completed: row.kind === 'reminder' && row.completedAt !== undefined,
                    },
                  ]
                : [],
            ),
            result.nextCursor,
          )
        }
        if (kind === 'announcement') {
          const result = await listNativeAnnouncements(db, tx, scope, input.cursor)
          return page(
            result.records.flatMap((row) =>
              isPublishedAnnouncement(row)
                ? [
                    {
                      id: row.id,
                      title: row.title,
                      body: row.body,
                      version: row.version,
                      publishedAt: row.publishedAt,
                    },
                  ]
                : [],
            ),
            result.nextCursor,
          )
        }
        const result = await listExpenseClaims(db, tx, scope, input.cursor)
        const rows = await Promise.all(
          result.records.map(async (row) => {
            const readable = await readExpenseClaim(row, expenseAccess, checkReceipt)
            if (!readable) return
            return {
              id: row.id,
              title: row.description,
              version: row.version,
              expense: {
                amount: row.amount,
                currency: row.currency,
                state: row.state,
                canReview: readable.canReview,
              },
            }
          }),
        )
        return page(
          rows.filter((row) => row !== undefined),
          result.nextCursor,
        )
      }

      const target = { ...scope, id: input.id }
      const now = Date.now()
      if (kind === 'task') {
        const store = projectTaskStore(db, tx, target)
        if (action === 'create')
          return {
            status: (
              await manageProjectTask(
                { action, task: { id: input.id, title: input.title, dueOn: input.date } },
                access,
                store,
              )
            ).status,
          }
        if (action === 'edit' || action === 'complete')
          return {
            status: (
              await manageProjectTask(action === 'edit' ? input : { action, now }, access, store)
            ).status,
          }
      }
      if (kind === 'event' || kind === 'reminder') {
        const store = calendarEntryStore(db, tx, target)
        if (action === 'create')
          return { status: (await createCalendarEntry({ ...input, kind }, access, store)).status }
        if (action === 'edit' || action === 'cancel' || action === 'complete') {
          return {
            status: (
              await manageCalendarEntry(
                action === 'edit' ? { ...input, action: 'reschedule' } : { action, now },
                access,
                store,
                kind,
              )
            ).status,
          }
        }
      }
      if (
        kind === 'announcement' &&
        (action === 'publish' || action === 'revise' || action === 'withdraw')
      )
        return {
          status: (
            await manageAnnouncement(
              { ...input, repositoryId },
              access,
              announcementStore(db, tx, target, scope.ownerGeneration),
            )
          ).status,
        }
      if (kind === 'expense') {
        const store = expenseClaimStore(db, tx, target, scope.ownerGeneration)
        if (action === 'submit') {
          return {
            status: (
              await submitExpenseClaim(
                { ...input, repositoryId, description: input.title },
                expenseAccess,
                store,
                checkReceipt,
              )
            ).status,
          }
        }
        if (action === 'approve' || action === 'reject')
          return {
            status: (
              await manageExpenseClaim(
                { ...input, repositoryId },
                expenseAccess,
                store,
                checkReceipt,
              )
            ).status,
          }
      }
      return { status: 'invalid' } as const
    }),
  )
}
