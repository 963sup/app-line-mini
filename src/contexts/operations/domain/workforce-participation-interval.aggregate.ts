import { matchesMovement } from './workforce-movement.entity.ts'
import type { Movement } from './workforce-movement.entity.ts'
import { isParticipationTime } from './workforce-working-time-time-interval.vo.ts'

type ParticipationInterval = Readonly<{
  id: string
  subject: string
  kind: 'movement' | 'break'
  from: number
  until?: number
}>

function canStartInterval(active: ParticipationInterval | undefined, now: number) {
  return !active && isParticipationTime(now)
}

function canEndInterval(
  active: ParticipationInterval | undefined,
  subject: string,
  kind: ParticipationInterval['kind'],
  endId: string,
  now: number,
): active is ParticipationInterval {
  return (
    !!active &&
    active.subject === subject &&
    active.kind === kind &&
    active.id === endId &&
    active.until === undefined &&
    isParticipationTime(active.from) &&
    isParticipationTime(now) &&
    active.from <= now
  )
}

type MovementInterval = ParticipationInterval & { destination?: Movement['destination'] }

/** A cancellation requires a destination and the matching global journey. */
export function movementIntervalAction(
  current: MovementInterval | undefined,
  journey: Movement | undefined,
  source: Movement['origin'],
) {
  if (!current || current.kind !== 'movement' || current.until !== undefined) return undefined
  return journey && matchesMovement(journey, current, source)
    ? ('cancelMovement' as const)
    : undefined
}

type IntervalAction =
  | { action: 'startBreak' }
  | { action: 'endBreak' | 'cancelMovement'; targetId: string }

/** Fresh intents refer to authoritative active pointers, not the history projection. */
export function availableParticipationIntervalActions(
  subject: string,
  currentBreak: ParticipationInterval | undefined,
  currentMovement: MovementInterval | undefined,
  journey: Movement | undefined,
  source: Movement['origin'],
  now: number,
): Array<IntervalAction> {
  const actions: Array<IntervalAction> = []
  if (canStartInterval(currentBreak, now)) actions.push({ action: 'startBreak' })
  else if (currentBreak && canEndInterval(currentBreak, subject, 'break', currentBreak.id, now))
    actions.push({ action: 'endBreak', targetId: currentBreak.id })
  const action = movementIntervalAction(currentMovement, journey, source)
  if (
    action &&
    currentMovement &&
    canEndInterval(currentMovement, subject, 'movement', currentMovement.id, now)
  )
    actions.push({ action, targetId: currentMovement.id })
  return actions
}

/** Movement and break have independent pairing keys. Neither changes the check-in pointer. */
export function changeParticipationInterval(
  active: ParticipationInterval | undefined,
  input: { id: string; subject: string; kind: ParticipationInterval['kind']; endId?: string },
  now: number,
) {
  const conflict = { status: 'conflict' } as const
  if (input.endId === undefined) {
    if (!canStartInterval(active, now)) return conflict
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
  if (!canEndInterval(active, input.subject, input.kind, input.endId, now)) return conflict
  return { status: 'ok', interval: { ...active, until: now, status: 'closed' } } as const
}
