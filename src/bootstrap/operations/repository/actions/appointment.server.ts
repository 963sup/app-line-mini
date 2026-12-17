import type { Firestore } from 'firebase-admin/firestore'
import type { Principal } from '../../../../core/identity/principal.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { adminFirestore, firestoreUnitOfWork } from '../../../../infrastructure/index.server.ts'
import {
  appointmentStore,
  dueAppointmentIds,
} from '../../../../infrastructure/persistence/repository/firestore/appointment.server.ts'
import {
  executeAppointment,
  manageAppointment,
} from '../../../../contexts/repository/contracts/application.ts'
import type { AppointmentInput } from '../../../../contexts/repository/contracts/operations/actions/appointment.contract.ts'
import { projectTaskAccess } from '../../../../contexts/project/contracts/application.ts'
import { contract as taskContract } from '../../../../contexts/project/contracts/operations/task/task.contract.ts'
import { performTaskInScope } from '../../project/task/task.server.ts'
import { readRepositorySummary } from '../collaboration.server.ts'
import { isFirebaseUserEnabled } from '../../../../infrastructure/integrations/firebase-admin/auth/identity.server.ts'
import * as v from 'valibot'

async function access(
  scope: TransactionScope,
  subject: string,
  ownerId: string,
  repositoryId: string,
) {
  const source = await readRepositorySummary(scope, repositoryId, subject)
  if (!source || source.ownerId !== ownerId) return
  return {
    ...projectTaskAccess({
      canManage: source.ownerAccess?.canManage === true,
      archived: source.archived,
    }),
    ownerGeneration: source.ownerGeneration,
  }
}

export function appointmentForActor(
  { subject }: Principal,
  input: AppointmentInput,
  db = adminFirestore(),
  now = Date.now(),
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  return firestoreUnitOfWork(db).run(async (scope) =>
    manageAppointment(
      subject,
      input,
      await access(scope, subject, input.ownerId, input.repositoryId),
      appointmentStore(scope),
      now,
    ),
  )
}

/** Existing scheduler, one bounded sweep. No external write inside the transaction; source task
 * and the immutable terminal outcome commit together. */
export async function processDueAppointments(db: Firestore = adminFirestore(), now = Date.now()) {
  const ids = await dueAppointmentIds(db, now)
  const work = firestoreUnitOfWork(db)
  let failed = 0
  for (const id of ids) {
    try {
      await work.run(async (scope) => {
        const store = appointmentStore(scope)
        const record = await store.read(id)
        if (!record || record.status !== 'pending' || record.scheduledAt > now) return
        const current = await access(scope, record.subject, record.ownerId, record.repositoryId)
        const allowed =
          !!current?.canWrite &&
          current.ownerGeneration === record.ownerGeneration &&
          (await isFirebaseUserEnabled(record.subject))
        await executeAppointment(record, now, allowed, store, async () => {
          const input = v.parse(taskContract.actions.create.input, {
            subject: record.subject,
            ownerId: record.ownerId,
            repositoryId: record.repositoryId,
            action: 'create',
            id: record.id,
            title: record.title,
            date: null,
          })
          const result = await performTaskInScope(scope, record.subject, input)
          return result.status
        })
      })
    } catch (error) {
      console.error('Scheduled operation remains due', id, error)
      failed++
    }
  }
  return failed
}
