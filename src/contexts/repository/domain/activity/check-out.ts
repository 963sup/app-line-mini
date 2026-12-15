export type ActivityLocation = {
  latitude: number
  longitude: number
  accuracy: number
  capturedAt: number
}

/** A check-in with an optional observed checkout, not a determination of work hours or employee presence. */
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

/** The per-User pairing reference; historical sessions remain owned by their source Repository. */
export type ActiveCheckIn = {
  ownerId: string
  repositoryId: string
  sessionId: string
  ownerGeneration: number
}

/** A source can be replaced after ineligibility or generation change. An archived source
 * remains visible for pairing on restoration until replaced by another eligible source.
 * This is a pairing rule, not proof of physical departure.
 */
export function activeCheckInSource(
  pointer: ActiveCheckIn,
  source: { ownerGeneration: number; archived: boolean } | undefined,
  here: boolean,
) {
  return Boolean(
    source && source.ownerGeneration === pointer.ownerGeneration && (here || !source.archived),
  )
}

/** Resolve the referenced session. Missing, mismatched or corrupt facts are not an empty slot. */
export function activeCheckInSession(
  pointer: ActiveCheckIn,
  session: CheckInSession | undefined,
  subject: string,
) {
  if (!session || session.id !== pointer.sessionId) return
  return currentCheckIn(session, subject, pointer.ownerGeneration) ?? undefined
}

/** Decide a new pairing transition from the transaction's resolved active state.
 * Null represents no valid source; undefined represents corruption and must reject.
 * The caller still verifies current operation eligibility and commits the accepted changes atomically.
 */
export function checkInOutDecision(
  active: { here: boolean; session: CheckInSession } | null | undefined,
  intent:
    | { action: 'check-in' }
    | { action: 'check-out'; sessionId?: string; requestedAt?: number },
  now: number,
) {
  if (active === undefined) return { status: 'conflict' } as const
  if (intent.action === 'check-in') {
    if (active) return { status: 'conflict' } as const
    return { status: 'ok', action: 'check-in' } as const
  }
  if (!active?.here || (intent.sessionId !== undefined && intent.sessionId !== active.session.id))
    return { status: 'conflict' } as const
  const checkedOutAt = checkOutTime(active.session, now, intent.requestedAt)
  if (checkedOutAt === undefined) return { status: 'conflict' } as const
  return { status: 'ok', action: 'check-out', session: active.session, checkedOutAt } as const
}
