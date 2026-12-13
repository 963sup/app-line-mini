import type { Firestore } from 'firebase-admin/firestore'
import type { Principal } from '../../../../core/identity/principal.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase/admin/firestore/unit-of-work.server.ts'
import {
  sourceReminderStore,
  dueSourceReminderIds,
} from '../../../../infrastructure/persistence/notification/firestore/source-reminder.server.ts'
import {
  manageSourceReminder,
  advanceSourceReminder,
  type SourceReminderTarget,
} from '../../../../contexts/notification/contracts/application.ts'
import {
  sourceDeadlineDue,
  nextSourceReminderCheck,
} from '../../../../contexts/automation/contracts/application.ts'
import type { SourceReminderInput } from '../../../../contexts/notification/contracts/operations/subscription/source-reminder.contract.ts'
import { readPublishedMilestoneDeadline } from '../../../dependencies/repository/firestore/classifications.server.ts'
import { readProjectDateDeadline } from '../../project/collaboration.server.ts'

function resolve(scope: TransactionScope, subject: string, target: SourceReminderTarget) {
  return target.kind === 'milestone'
    ? readPublishedMilestoneDeadline(scope, subject, target.repositoryId, target.milestoneId)
    : readProjectDateDeadline(scope, subject, target.projectId, target.itemId, target.fieldId)
}

export function sourceReminderForActor(
  actor: Principal,
  input: SourceReminderInput,
  work = firestoreUnitOfWork(),
  now = Date.now(),
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' as const }
  return work.run((scope) =>
    manageSourceReminder(
      input,
      sourceReminderStore(scope),
      (subject, target) => resolve(scope, subject, target),
      now,
    ),
  )
}

/** An in-app receipt is actual delivery. This is not an external push or a queue acknowledgment. */
export async function processDueSourceReminders(
  db: Firestore = adminFirestore(),
  now = Date.now(),
) {
  const work = firestoreUnitOfWork(db)
  const ids = await dueSourceReminderIds(db, now)
  let failed = 0
  // Bound native work; retries of the same due batch retain the existing receipt.
  for (const id of ids) {
    try {
      await work.run(async (scope) => {
        const store = sourceReminderStore(scope)
        const record = await store.readById(id)
        if (!record || !record.enabled || record.nextAt === null || record.nextAt > now) return
        const source = await resolve(scope, record.recipientId, record.target)
        const next = advanceSourceReminder(
          record,
          source,
          now,
          nextSourceReminderCheck(now),
          !!source && sourceDeadlineDue(source.dueOn, now),
        )
        if (next !== record) store.save(next)
      })
    } catch (error) {
      console.error('Source reminder delivery failed', error)
      failed++
    }
  }
  return failed
}
