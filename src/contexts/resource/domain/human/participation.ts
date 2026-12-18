export type ParticipationIntent =
  | { action: 'check-in' }
  | { action: 'check-out'; sessionId?: string; requestedAt?: number }

/** Source read access alone does not qualify a visitor to participate. */
export function canParticipate(subject: string, ownerId: string, organizationMember: boolean) {
  return subject === ownerId || organizationMember
}

export type ActivityLocation = {
  latitude: number
  longitude: number
  accuracy: number
  capturedAt: number
}

/** Human observations and requests use nonnegative, representable Date milliseconds. */
export function isParticipationTime(time: number) {
  return Number.isSafeInteger(time) && time >= 0 && time <= 8.64e15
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
export function canRetainCheckInSource(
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
  if (
    !session ||
    session.id !== pointer.sessionId ||
    session.subject !== subject ||
    session.checkedOutAt !== undefined ||
    !isParticipationTime(session.checkedInAt)
  )
    return
  const generation = session.ownerGeneration ?? 0
  if (!Number.isSafeInteger(generation) || generation < 0 || generation !== pointer.ownerGeneration)
    return
  return session
}

/** Decide a new pairing transition from the transaction's resolved active state.
 * Null represents no valid source; undefined represents corruption and must reject.
 * The caller still verifies current operation eligibility and commits the accepted changes atomically.
 */
export function checkInOutDecision(
  active: { here: boolean; session: CheckInSession } | null | undefined,
  intent: ParticipationIntent,
  now: number,
) {
  if (active === undefined || !isParticipationTime(now)) return { status: 'conflict' } as const
  if (intent.action === 'check-in') {
    if (active) return { status: 'conflict' } as const
    return { status: 'ok', action: 'check-in' } as const
  }
  if (!active?.here || (intent.sessionId !== undefined && intent.sessionId !== active.session.id))
    return { status: 'conflict' } as const
  // Delayed group commands cannot pair a check-in created after the request.
  if (intent.requestedAt !== undefined && active.session.checkedInAt > intent.requestedAt)
    return { status: 'conflict' } as const
  const checkedOutAt = Math.max(now, active.session.checkedInAt)
  return { status: 'ok', action: 'check-out', session: active.session, checkedOutAt } as const
}

export function activeReference(
  data: Record<string, unknown> | undefined,
): ActiveCheckIn | null | undefined {
  if (!data) return null
  const { ownerId, repositoryId, sessionId, ownerGeneration } = data
  if (
    typeof ownerId !== 'string' ||
    !ownerId ||
    ownerId.includes('/') ||
    typeof repositoryId !== 'string' ||
    !repositoryId ||
    repositoryId.includes('/') ||
    typeof sessionId !== 'string' ||
    !sessionId ||
    sessionId.includes('/') ||
    typeof ownerGeneration !== 'number' ||
    !Number.isSafeInteger(ownerGeneration) ||
    ownerGeneration < 0
  )
    return
  return { ownerId, repositoryId, sessionId, ownerGeneration }
}

export type ParticipationInterval = {
  id: string
  subject: string
  kind: 'movement' | 'break'
  from: number
  until?: number
}

/** Movement and break have independent pairing keys. Neither changes the check-in pointer. */
export function changeParticipationInterval(
  active: ParticipationInterval | undefined,
  input: { id: string; subject: string; kind: ParticipationInterval['kind']; endId?: string },
  now: number,
) {
  const conflict = { status: 'conflict' } as const
  if (!isParticipationTime(now)) return conflict
  if (input.endId === undefined) {
    if (active) return conflict
    return {
      status: 'ok',
      interval: {
        id: input.id,
        subject: input.subject,
        kind: input.kind,
        from: now,
        status: 'open',
      },
    } as const
  }
  if (
    !active ||
    active.subject !== input.subject ||
    active.kind !== input.kind ||
    active.id !== input.endId ||
    active.until !== undefined ||
    !isParticipationTime(active.from) ||
    active.from > now
  )
    return conflict
  return { status: 'ok', interval: { ...active, until: now, status: 'closed' } } as const
}

export type ParticipationCorrection = {
  id: string
  subject: string
  sessionId?: string
  checkedInAt: number
  checkedOutAt: number
  reason: string
  requestedAt: number
}

/** A proposed replacement interval is separate from the original observation. */
export function correctParticipation(
  subject: string,
  input: Omit<ParticipationCorrection, 'subject' | 'requestedAt'>,
  original: CheckInSession | undefined,
  now: number,
) {
  if (original && original.subject !== subject) return { status: 'forbidden' } as const
  if (input.sessionId !== original?.id) return { status: 'conflict' } as const
  const { checkedInAt, checkedOutAt } = input
  if (
    !subject.trim() ||
    !input.id.trim() ||
    !input.reason.trim() ||
    ![checkedInAt, checkedOutAt, now].every(isParticipationTime) ||
    checkedInAt >= checkedOutAt ||
    checkedOutAt > now
  )
    return { status: 'invalid' } as const
  const correction = {
    ...input,
    status: 'pending' as const,
    subject,
    reason: input.reason.trim(),
    requestedAt: now,
  }
  return { status: 'ok', correction } as const
}
