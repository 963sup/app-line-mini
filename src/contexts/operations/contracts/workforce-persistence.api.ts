import type {
  ParticipationCommand,
  ParticipationQuery,
} from '../application/workforce-participation.out-port.ts'

import type {
  Access,
  ActivityInput,
  ActivityResult,
  ActivityWrite,
  CheckInOutEvent,
} from './workforce-activity.schema.ts'

export type { GroupCheckInRecord } from '../domain/workforce-attendance-group-check-in.policy.ts'
export type { Access, ActivityScope, ActivityWrite } from './workforce-activity.schema.ts'
export type { Movement } from '../domain/workforce-movement.entity.ts'
export type {
  ParticipationCommand,
  ParticipationQuery,
  ParticipationSource,
} from '../application/workforce-participation.out-port.ts'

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

export type { HumanRecords } from '../application/workforce-human-records.out-port.ts'
export type { ActiveCheckIn } from '../domain/workforce-attendance-participation.aggregate.ts'
export type { CalendarCache } from '../application/workforce-calendar-cache.out-port.ts'
