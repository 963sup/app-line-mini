import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { manageProjectTask } from '../../../contexts/project/contracts/application.ts'
import { manageCalendarEntry } from '../../../contexts/schedule/contracts/application.ts'
import { manageAnnouncement } from '../../../contexts/content/contracts/application.ts'
import {
  expenseMinorUnits,
  manageExpenseClaim,
} from '../../../contexts/finance/contracts/application.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  projectTaskStore,
  listNativeTasks,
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
import {
  readRepositorySummary,
  repositoryFileRevisionExists,
} from '../repository/collaboration.server.ts'
import type { NativeToolsInput } from './native-input.ts'

export type NativeToolRow = {
  id: string
  title: string
  date?: string | null
  completed?: boolean
  body?: string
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
      const repository = await readRepositorySummary(txScope, repositoryId, subject)
      if (!repository || repository.ownerId !== ownerId) return { status: 'not-found' } as const
      const access = {
        canManage: repository.ownerAccess?.canManage === true,
        archived: repository.archived,
        organizationMember: ownerId.startsWith('organization:') && !!repository.ownerAccess,
        subject,
      }
      const scope = { ownerId, repositoryId, ownerGeneration: repository.ownerGeneration }
      const checkReceipt = (ref: { fileId: string; revisionId: string }) =>
        repositoryFileRevisionExists(txScope, repositoryId, ref.fileId, ref.revisionId)
      if ((kind === 'task' || kind === 'event' || kind === 'reminder') && !access.canManage)
        return { status: 'forbidden' } as const
      if (kind === 'expense' && !access.organizationMember) return { status: 'forbidden' } as const
      if (action === 'list') {
        function page(rows: NativeToolRow[], nextCursor: string | null) {
          return {
            status: 'ok',
            rows,
            nextCursor,
            canWrite: !access.archived && (access.canManage || kind === 'expense'),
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
              row.kind === kind && row.cancelledAt === undefined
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
              row.state === 'published'
                ? [{ id: row.id, title: row.title, body: row.body, version: row.version }]
                : [],
            ),
            result.nextCursor,
          )
        }
        const result = await listExpenseClaims(db, tx, scope, input.cursor)
        const rows = await Promise.all(
          result.records.map(async (row) => {
            if (
              !(access.canManage || row.submitter === subject) ||
              !(await checkReceipt(row.evidence))
            )
              return
            return {
              id: row.id,
              title: row.description,
              version: row.version,
              expense: {
                amount: row.amount,
                currency: row.currency,
                state: row.state,
                canReview: access.canManage && !access.archived && row.submitter !== subject,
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
        if (action === 'create') {
          if (kind === 'reminder' && input.date === null) return { status: 'invalid' } as const
          const entry =
            kind === 'reminder' && input.date !== null
              ? { id: input.id, kind, title: input.title, date: input.date }
              : { id: input.id, kind: 'event' as const, title: input.title, date: input.date }
          return { status: (await manageCalendarEntry({ action, entry }, access, store)).status }
        }
        if (action === 'edit' || action === 'cancel' || action === 'complete') {
          const current = await store.read()
          if (current === null) return { status: 'forbidden' } as const
          if (current?.kind !== kind) return { status: 'not-found' } as const
          return {
            status: (
              await manageCalendarEntry(
                action === 'edit' ? { ...input, action: 'reschedule' } : { action, now },
                access,
                store,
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
              input,
              access,
              announcementStore(db, tx, target, scope.ownerGeneration),
            )
          ).status,
        }
      if (kind === 'expense') {
        const store = expenseClaimStore(db, tx, target, scope.ownerGeneration)
        if (action === 'submit') {
          const amount = expenseMinorUnits(input.amount, input.currency)
          if (amount === undefined) return { status: 'invalid' } as const
          return {
            status: (
              await manageExpenseClaim(
                { ...input, amount, description: input.title },
                access,
                store,
                checkReceipt,
              )
            ).status,
          }
        }
        if (action === 'approve' || action === 'reject')
          return { status: (await manageExpenseClaim(input, access, store, checkReceipt)).status }
      }
      return { status: 'invalid' } as const
    }),
  )
}
