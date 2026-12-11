import * as v from 'valibot'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { contract as calendarContract } from '../../../contexts/schedule/contracts/operations/calendar-entry/calendar-entry.contract.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { contract as taskContract } from '../../../contexts/project/contracts/operations/task/task.contract.ts'
import { performTask } from '../project/task/task.server.ts'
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

/** Compatibility transport for existing callers; source contexts own the operations. */
export async function nativeTools(
  actor: Principal,
  input: NativeToolsInput,
  db = adminFirestore(),
): Promise<NativeToolsResult> {
  const { subject } = actor
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' }
  const { action, kind, repositoryId } = input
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
  const task = v.safeParse(taskContract.input, input)
  return task.success ? performTask(actor, task.output, db) : { status: 'invalid' }
}
