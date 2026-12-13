export type ActivityLocation = {
  latitude: number
  longitude: number
  accuracy: number
  capturedAt: number
}

/** A check-in with an optional observed checkout, not a work-hours or attendance decision. */
export type CheckInSession = {
  id: string
  subject: string
  checkedInAt: number
  /** Historical rows without a generation remain legacy; new sessions pin the observed Owner generation. */
  ownerGeneration?: number
  checkedOutAt?: number
  checkInLocation?: ActivityLocation | null
  checkOutLocation?: ActivityLocation | null
}

/** Null means no pairing in the current generation; undefined means an invalid pointer.
 * An older unmatched record remains historical and must never be completed by a new generation.
 */
export function currentCheckIn(
  session: CheckInSession | null | undefined,
  subject: string,
  generation: number,
) {
  if (!session) return session
  const recordedGeneration = session.ownerGeneration ?? 0
  if (
    session.subject !== subject ||
    session.checkedOutAt !== undefined ||
    !Number.isSafeInteger(recordedGeneration) ||
    recordedGeneration < 0 ||
    recordedGeneration > generation
  )
    return undefined
  return recordedGeneration === generation ? session : null
}

/** A delayed group command cannot pair a check-in that occurred after it was sent. */
export function checkOutTime(session: CheckInSession, now: number, requestedAt?: number) {
  if (requestedAt !== undefined && session.checkedInAt > requestedAt) return undefined
  return Math.max(now, session.checkedInAt)
}
