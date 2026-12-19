import type {
  ParticipationCommand,
  ParticipationQuery,
} from '../application/ports/out/participation/participation.ts'

import type {
  Access,
  ActivityInput,
  ActivityResult,
  ActivityWrite,
  CheckInOutEvent,
} from './activity.ts'

export type { GroupCheckInRecord } from '../domain/attendance/group-check-in.ts'
export type {
  Access,
  ActivityScope,
  ActivityWrite,
  ActivityInput,
  CheckInSession,
} from './activity.ts'
export type {
  ParticipationCommand,
  ParticipationQuery,
  ParticipationSource,
  Movement,
} from '../application/ports/out/participation/participation.ts'

export type ParticipationHandlers = {
  readParticipation: (
    source: ParticipationQuery,
    subject: string,
    input: Extract<ActivityInput, { action: 'list' | 'participation' }>,
    access: Access,
  ) => Promise<Extract<ActivityResult, { status: 'ok' }> | { status: 'conflict' | 'forbidden' }>
  recordParticipation: (
    source: ParticipationCommand,
    subject: string,
    input: ActivityWrite,
    access: Access,
    now: number,
  ) => Promise<
    | { status: 'ok'; event?: CheckInOutEvent }
    | { status: 'conflict' | 'location-required' | 'outside-geofence' | 'location-inaccurate' }
  >
}

export type { HumanRecords } from '../application/ports/out/participation/human-records.ts'
export type { ActiveCheckIn } from '../domain/attendance/participation.ts'
export type { CalendarCache } from '../application/ports/out/participation/calendar-cache.ts'
