import type { Movement } from '../../../../domain/movement/movement.ts'
import type { HumanRecords } from './human-records.ts'
import type { FenceObservation } from '../../../../domain/attendance/check-geofence.ts'
import type { Access, ActivityScope, CheckInOutEvent } from '../../../../contracts/index.ts'
import type { ActiveCheckIn, CheckInSession } from '../../../../domain/attendance/participation.ts'

/** Bound to one authenticated actor, target and transaction, including reauthorization. */
type Endpoint = ActivityScope & { ownerGeneration: number }
export type { Movement }
export type ParticipationSource = {
  movement: () => Promise<Movement | undefined>
  pointer: () => Promise<Record<string, unknown> | undefined>
  authorize: (scope: ActivityScope) => Promise<Access | undefined>
  session: (scope: ActivityScope, id: string) => Promise<CheckInSession | undefined>
}
type Filter = { member?: string; from?: number; until?: number }
export type ParticipationQuery = ParticipationSource & {
  list: (filter: Filter, limit: number) => Promise<Array<CheckInSession>>
  observations: (filter: Filter) => Promise<Array<Pick<CheckInSession, 'subject' | 'checkedInAt'>>>
}
export type ParticipationCommand = ParticipationSource & {
  key: (parts: ReadonlyArray<string | number | null>) => string
  movementRecords: (origin: Endpoint) => Pick<HumanRecords, 'open' | 'commit'>
  setMovement: (movement: Movement | undefined) => void
  receipt: (id: string) => Promise<Record<string, unknown> | undefined>
  fences: () => Promise<Array<FenceObservation>>
  start: (session: CheckInSession, pointer: ActiveCheckIn) => Promise<void>
  finish: (id: string, update: Pick<CheckInSession, 'checkedOutAt' | 'checkOutLocation'>) => void
  record: (
    event: CheckInOutEvent,
    receipt: { ownerGeneration: number; fingerprint: string },
  ) => Promise<void>
}
