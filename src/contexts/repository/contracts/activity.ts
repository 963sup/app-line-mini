import type { ActivityLocation, CheckInSession } from '../domain/activity/check-out.ts'
import type { EventFact } from '../../../core/event/fact.ts'

export type { ActivityLocation, CheckInSession } from '../domain/activity/check-out.ts'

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
}

export type ActivityInput = {
  ownerId: string
  repositoryId: string
} & (
  | { action: 'list'; sessionId?: string; member?: string; from?: number; until?: number }
  | { action: 'participation'; member?: string; from?: number; until?: number }
  | {
      action: 'check-in'
      requestId: string
      expectedOwnerGeneration?: number
      location?: ActivityLocation | null
    }
  | {
      action: 'check-out'
      requestId: string
      sessionId: string
      expectedOwnerGeneration?: number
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
