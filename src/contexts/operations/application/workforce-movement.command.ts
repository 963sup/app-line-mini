import { matchesMovement } from '../domain/workforce-movement.entity.ts'
import type { Access, ActivityWrite } from '../contracts/workforce-public.api.ts'
import type { Movement } from '../domain/workforce-movement.entity.ts'
import type { ParticipationCommand } from '../ports/outbound/workforce-participation.out-port.ts'
import { changeParticipationInterval } from '../domain/workforce-attendance-participation.aggregate.ts'

/** Resolve all reads before staging either side of the attendance transition. */
export async function prepareMovement(
  source: ParticipationCommand,
  subject: string,
  input: ActivityWrite,
  access: Access,
  id: string,
  at: number,
) {
  const current = await source.movement()
  if (input.action === 'check-out') {
    if (current) return false
    const destination = input.destination
    if (!destination) return
    if (!input.sessionId || destination.repositoryId === input.repositoryId) return false
    const permission = await source.authorize(destination)
    if (
      !permission ||
      permission.archived ||
      permission.ownerGeneration !== destination.ownerGeneration
    )
      return false
    const origin = {
      ownerId: input.ownerId,
      repositoryId: input.repositoryId,
      ownerGeneration: access.ownerGeneration,
    }
    const records = source.movementRecords(origin)
    const result = changeParticipationInterval(
      await records.open(subject, 'movement'),
      { id, subject, kind: 'movement' },
      at,
    )
    if (result.status !== 'ok') return false
    const movement: Movement = { id, origin, destination, from: at }
    return () => {
      records.commit(id, id, { ...result.interval, requestedAt: at, destination })
      source.setMovement(movement)
    }
  }
  if (input.expectedMovementId !== undefined && input.expectedMovementId !== current?.id)
    return false
  if (!current) return
  const { origin, destination, from } = current
  if (
    destination.repositoryId !== input.repositoryId ||
    destination.ownerId !== input.ownerId ||
    destination.ownerGeneration !== access.ownerGeneration ||
    !input.location ||
    input.location.capturedAt < from
  )
    return false
  const records = source.movementRecords(origin)
  const row = await records.open(subject, 'movement')
  if (!row || !matchesMovement(current, row, origin)) return false
  const result = changeParticipationInterval(
    row,
    { id, subject, kind: 'movement', endId: current.id },
    at,
  )
  if (result.status !== 'ok') return false
  return () => {
    records.commit(id, id, { ...result.interval, requestedAt: from, destination })
    source.setMovement(undefined)
  }
}
