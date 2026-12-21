import type { WorkingTime } from './workforce-working-time.schema.ts'
import type {
  ActivityLocation,
  CheckInSession,
} from '../domain/workforce-attendance-participation.aggregate.ts'
import type { EventFact } from '../../../core/event/event-fact.core.ts'

export type {
  ActivityLocation,
  CheckInSession,
} from '../domain/workforce-attendance-participation.aggregate.ts'

export type CheckInOutEvent = EventFact<'activity.checked-in' | 'activity.checked-out'> & {
  repositoryId: string
  ownerId: string
  sessionId: string
  /** Only new affiliated checkouts carry this immutable observation. Never include coordinates. */
  checkout?: {
    checkedInAt: number
    checkedOutAt: number
    ownerGeneration: number
    enterpriseId: string
    affiliationVersion: number
  }
  actorId: string
  privateResult?: { ownerGeneration: number }
}

export type ActivityInput = {
  ownerId: string
  repositoryId: string
  expectedSubject?: string
} & (
  | { action: 'list'; sessionId?: string; member?: string; from?: number; until?: number }
  | { action: 'participation'; member?: string; from?: number; until?: number }
  | {
      action: 'check-in'
      expectedMovementId?: string
      requestId: string
      expectedOwnerGeneration?: number
      notifySelf?: true
      location?: ActivityLocation | null
    }
  | {
      action: 'check-out'
      destination?: ActivityScope & { ownerGeneration: number }
      requestId: string
      sessionId: string
      expectedOwnerGeneration?: number
      notifySelf?: true
      location?: ActivityLocation | null
    }
)

export type ActivityResult =
  | { status: 'ok'; participants: Array<string>; calendar: Record<string, number> }
  | {
      status:
        | 'forbidden'
        | 'conflict'
        | 'unauthenticated'
        | 'ok'
        | 'location-required'
        | 'outside-geofence'
        | 'location-inaccurate'
    }
  | {
      status: 'ok'
      archived: boolean
      ownerGeneration: number
      canManage: boolean
      current: CheckInSession | null | undefined
      activeElsewhere: boolean
      workingTime?: WorkingTime
      sessions: Array<CheckInSession>
    }

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** Validate one owner segment. Personal ownership is verified against the principal in the transaction. */
export function parseActivity(
  input: ActivityInput | null | undefined,
  isOrganizationId: (value: string) => boolean,
) {
  if (
    !input ||
    typeof input.ownerId !== 'string' ||
    (!isOrganizationId(input.ownerId) && !/^[^/:\s]{1,128}$/.test(input.ownerId)) ||
    typeof input.repositoryId !== 'string' ||
    !uuid.test(input.repositoryId)
  )
    throw new Error('無效的活動範圍')
  if (
    input.expectedSubject !== undefined &&
    (typeof input.expectedSubject !== 'string' ||
      !input.expectedSubject.trim() ||
      input.expectedSubject.length > 128)
  )
    throw new Error('無效的活動身分')
  if (input.action === 'list' || input.action === 'participation') {
    if (
      input.action === 'list' &&
      input.sessionId !== undefined &&
      (typeof input.sessionId !== 'string' || !/^[a-f0-9]{64}$/.test(input.sessionId))
    )
      throw new Error('無效的場次')
    const { member, from, until } = input
    if (
      (member !== undefined &&
        (typeof member !== 'string' || !member.trim() || member.length > 128)) ||
      (from !== undefined && (!Number.isSafeInteger(from) || from < 0)) ||
      (until !== undefined && (!Number.isSafeInteger(until) || until <= (from ?? 0)))
    )
      throw new Error('無效的活動查詢條件')
    return input
  }
  if (
    !['check-in', 'check-out'].includes(input.action) ||
    typeof input.requestId !== 'string' ||
    !uuid.test(input.requestId) ||
    (input.expectedOwnerGeneration !== undefined &&
      (!Number.isSafeInteger(input.expectedOwnerGeneration) ||
        input.expectedOwnerGeneration < 0)) ||
    (input.action === 'check-out' &&
      (typeof input.sessionId !== 'string' || !/^[0-9a-f]{64}$/.test(input.sessionId)))
  )
    throw new Error('無效的活動操作')
  if (input.action === 'check-out' && input.destination !== undefined) {
    const target = input.destination
    if (
      !uuid.test(target.repositoryId) ||
      target.repositoryId === input.repositoryId ||
      typeof target.ownerId !== 'string' ||
      (!isOrganizationId(target.ownerId) && !/^[^/:\s]{1,128}$/.test(target.ownerId)) ||
      !Number.isSafeInteger(target.ownerGeneration) ||
      target.ownerGeneration < 0 ||
      input.expectedOwnerGeneration === undefined ||
      !input.expectedSubject
    )
      throw Error('無效的移動目的地')
  }
  const notification: unknown = input.notifySelf
  if (
    notification !== undefined &&
    (notification !== true || !input.expectedSubject || input.expectedOwnerGeneration === undefined)
  )
    throw Error('無效的本人通知意圖')
  const location = input.location
  if (location == null) return { ...input, location: null }
  const { latitude, longitude, accuracy, capturedAt } = location
  if (
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180 ||
    !Number.isFinite(accuracy) ||
    accuracy < 0 ||
    !Number.isSafeInteger(capturedAt) ||
    capturedAt <= 0 ||
    capturedAt > 8.64e15
  )
    throw new Error('無效的活動定位資料')
  return { ...input, location: { latitude, longitude, accuracy, capturedAt } }
}
export type Access = {
  affiliation?: Pick<
    NonNullable<CheckInOutEvent['checkout']>,
    'enterpriseId' | 'affiliationVersion'
  >
  canManage: boolean
  archived: boolean
  ownerGeneration: number
}
export type ActivityScope = { ownerId: string; repositoryId: string }
export type ActivityWrite =
  | Extract<ActivityInput, { action: 'check-in' }>
  | (Omit<Extract<ActivityInput, { action: 'check-out' }>, 'sessionId'> &
      ({ sessionId: string; requestedAt?: never } | { sessionId?: never; requestedAt: number }))
