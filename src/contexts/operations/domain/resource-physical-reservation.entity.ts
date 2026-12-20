import type { Item } from './resource-physical-item.aggregate.ts'
import type { ResourceScope } from '../../../core/resource/resource-scope.core.ts'
import { sameResourceRef } from '../../../core/resource/resource-ref.core.ts'

type Period = Readonly<{ from: number; until: number }>
type Reservation = Period &
  Readonly<{ id: string; requestId: string; workId: string; subject: string }>
export type Equipment = Pick<Item, 'scope' | 'id'> &
  Readonly<{
    available: Period
    reservations: ReadonlyArray<Reservation>
  }>

function isValidReservationPeriod({ from, until }: Period) {
  return Number.isSafeInteger(from) && Number.isSafeInteger(until) && from < until
}

/** Trusted current equipment snapshot. A proposal still requires an atomic source commit. */
export function proposeReservation(
  equipment: Equipment,
  intent: Omit<Reservation, 'id'> & { scope: ResourceScope; equipmentId: string },
  canReserve: boolean,
) {
  if (
    canReserve !== true ||
    !sameResourceRef(equipment.scope, intent.scope) ||
    equipment.id !== intent.equipmentId
  )
    return { status: 'forbidden' } as const
  const { subject, requestId, workId, from, until } = intent
  if (
    ![subject, requestId, workId, equipment.id, equipment.scope.id].every((id) => id.trim()) ||
    !isValidReservationPeriod(intent)
  )
    return { status: 'invalid' } as const
  const prior = equipment.reservations.find(
    (r) => r.subject === subject && r.requestId === requestId,
  )
  if (prior)
    return prior.workId === workId && prior.from === from && prior.until === until
      ? ({ status: 'replay', reservationId: prior.id } as const)
      : ({ status: 'conflict' } as const)
  const { available } = equipment
  if (!isValidReservationPeriod(available) || from < available.from || until > available.until)
    return { status: 'unavailable' } as const
  let adjacent = false
  for (const r of equipment.reservations) {
    if (!isValidReservationPeriod(r) || (from < r.until && r.from < until))
      return { status: 'conflict' } as const
    if (from === r.until || until === r.from) adjacent = true
  }
  return adjacent ? ({ status: 'pending-policy' } as const) : ({ status: 'proposed' } as const)
}
