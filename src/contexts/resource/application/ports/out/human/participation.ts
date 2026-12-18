import type { FenceObservation } from '../../../../domain/human/check-geofence.ts'
import type { Access, ActivityScope, CheckInOutEvent } from '../../../../contracts/index.ts'
import type { ActiveCheckIn, CheckInSession } from '../../../../domain/human/participation.ts'

/** Bound to one authenticated actor, target and transaction, including reauthorization. */
export type ParticipationSource = {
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
  receipt: (id: string) => Promise<Record<string, unknown> | undefined>
  fences: () => Promise<Array<FenceObservation>>
  start: (session: CheckInSession, pointer: ActiveCheckIn) => Promise<void>
  finish: (id: string, update: Pick<CheckInSession, 'checkedOutAt' | 'checkOutLocation'>) => void
  record: (
    event: CheckInOutEvent,
    receipt: { ownerGeneration: number; fingerprint: string },
  ) => Promise<void>
}
