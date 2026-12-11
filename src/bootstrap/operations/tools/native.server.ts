import * as v from 'valibot'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import {
  manageProjectTask,
  projectTaskAccess,
} from '../../../contexts/project/contracts/application.ts'
import { contract as calendarContract } from '../../../contexts/schedule/contracts/operations/calendar-entry/calendar-entry.contract.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  projectTaskStore,
  listNativeTasks,
  listUserTasks,
  userTaskStore,
} from '../../../infrastructure/persistence/project/firestore/task.server.ts'
import { readRepositorySummary } from '../repository/collaboration.server.ts'
import { readResourceOwnerAccess } from '../iam/resource-owner-access.server.ts'
import { performCalendarEntry } from '../schedule/calendar-entry/calendar-entry.server.ts'
import { performAnnouncement, performAnnouncementList } from '../content/announcement.server.ts'
import {
  performExpenseClaim,
  performExpenseClaimList,
  performExpenseClaimMajorSubmission,
} from '../finance/expense-claim.server.ts'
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

type NativeToolsResult =
  | { status: 'ok'; rows: NativeToolRow[]; nextCursor: string | null; canWrite: boolean }
  | { status: 'ok' | 'invalid' | 'forbidden' | 'not-found' | 'conflict' | 'unauthenticated' }

/** Compatibility transport for existing callers; source contexts own non-Project operations. */
export async function nativeTools(
  actor: Principal,
  input: NativeToolsInput,
  db = adminFirestore(),
): Promise<NativeToolsResult> {
  const { subject } = actor
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' }
  const { action, kind, ownerId, repositoryId } = input
  if (kind !== 'task') {
    if (repositoryId === undefined) return { status: 'not-found' }
    if (kind === 'event' || kind === 'reminder') {
      const parsed = v.safeParse(calendarContract.input, {
        ...input,
        action: action === 'edit' ? 'reschedule' : action,
      })
      if (!parsed.success) return { status: 'invalid' }
      const result = await performCalendarEntry(actor, parsed.output, db)
      return 'rows' in result ? result : { status: result.status }
    }
    if (kind === 'announcement') {
      if (action === 'list') return performAnnouncementList(actor, { ...input, repositoryId }, db)
      if (action === 'publish' || action === 'revise' || action === 'withdraw')
        return { status: (await performAnnouncement(actor, { ...input, repositoryId }, db)).status }
      return { status: 'invalid' }
    }
    if (action === 'list') return performExpenseClaimList(actor, { ...input, repositoryId }, db)
    if (action === 'submit')
      return {
        status: (
          await performExpenseClaimMajorSubmission(
            actor,
            { ...input, repositoryId, description: input.title },
            db,
          )
        ).status,
      }
    if (action === 'approve' || action === 'reject')
      return { status: (await performExpenseClaim(actor, { ...input, repositoryId }, db)).status }
    return { status: 'invalid' }
  }
  // Project task behavior remains unchanged; its source migration is outside this PR.
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (txScope) => {
      if (repositoryId === undefined) {
        if (ownerId !== subject) return { status: 'not-found' } as const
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
      const scope = { ownerId, repositoryId, ownerGeneration: repository.ownerGeneration }
      const eligibility = projectTaskAccess(access)
      if (!eligibility.canRead) return { status: 'forbidden' } as const
      if (action === 'list') {
        function page(rows: NativeToolRow[], nextCursor: string | null) {
          return { status: 'ok', rows, nextCursor, canWrite: eligibility.canWrite } as const
        }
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
      const target = { ...scope, id: input.id }
      const now = Date.now()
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
      return { status: 'invalid' } as const
    }),
  )
}
