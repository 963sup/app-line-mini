import {
  changeAppointment,
  type AppointmentCommand,
} from '../../../domain/appointment/appointment.ts'
import type { AppointmentStore } from '../../ports/out/appointment/appointment-store.ts'

/** Authorization facts and the versioned record must come from the same transaction. */
export async function manageAppointment(
  command: AppointmentCommand,
  { canManage, archived }: { canManage: boolean; archived: boolean },
  store: AppointmentStore,
) {
  const current = await store.read()
  if (current === null) return { status: 'not-found' } as const
  if (command.action === 'read') {
    if (!current) return { status: 'not-found' } as const

    return { status: 'ok', record: current } as const
  }
  if (archived || !canManage) return { status: 'forbidden' } as const
  const next = changeAppointment(current, command)
  if (!next) return { status: 'conflict' } as const

  if (next !== current) store.save(next)

  return { status: 'ok', record: next } as const
}
