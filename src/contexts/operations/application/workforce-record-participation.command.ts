import type { Access, ActivityWrite, CheckInOutEvent } from '../contracts/workforce-public.api.ts'
import type { ParticipationCommand } from '../ports/outbound/workforce-participation.out-port.ts'
import { prepareMovement } from './workforce-movement.command.ts'
import { activeParticipation } from './workforce-active-participation.query.ts'
import { checkInOutDecision } from '../domain/workforce-attendance-participation.aggregate.ts'
import { validObservation } from '../domain/workforce-attendance-location.vo.ts'
import { checkGeofences } from '../domain/workforce-attendance-check-geofence.specification.ts'
import {
  checkInReceiptIntent,
  checkInReceiptStatus,
} from '../domain/workforce-attendance-check-in-receipt.vo.ts'

export async function recordParticipation(
  source: ParticipationCommand,
  subject: string,
  input: ActivityWrite,
  access: Access,
  now: number,
) {
  if (
    input.expectedOwnerGeneration !== undefined &&
    input.expectedOwnerGeneration !== access.ownerGeneration
  )
    return { status: 'conflict' } as const
  const { ownerId, repositoryId } = input

  const eventId = source.key(['activity', repositoryId, ownerId, subject, input.requestId])
  const existing = await source.receipt(eventId)
  const intent = checkInReceiptIntent(input, access.ownerGeneration, source.key)
  const receiptStatus = checkInReceiptStatus(intent, existing)
  if (receiptStatus) return { status: receiptStatus } as const
  // Only new mutations are subject to the container's write lifecycle.
  if (access.archived) return { status: 'conflict' } as const

  if (!validObservation(input.location, now)) return { status: 'location-required' } as const
  const fenceStatus = checkGeofences(await source.fences(), input.location.accuracy)
  if (fenceStatus) return { status: fenceStatus } as const
  const pointed = await activeParticipation(source, subject, input, access)
  const decision = checkInOutDecision(pointed, input, now)
  if (decision.status !== 'ok') return { status: decision.status } as const
  const movement = await prepareMovement(
    source,
    subject,
    input,
    access,
    eventId,
    decision.action === 'check-out' ? decision.checkedOutAt : now,
  )
  if (movement === false) return { status: 'conflict' } as const
  if (decision.action === 'check-in') {
    await source.start(
      {
        id: eventId,
        subject,
        checkedInAt: now,
        ownerGeneration: access.ownerGeneration,
        checkInLocation: input.location,
      },
      { ownerId, repositoryId, sessionId: eventId, ownerGeneration: access.ownerGeneration },
    )
  } else {
    source.finish(decision.session.id, {
      checkedOutAt: decision.checkedOutAt,
      checkOutLocation: input.location,
    })
  }
  movement?.()
  const event: CheckInOutEvent = {
    id: eventId,
    repositoryId,
    ownerId,
    actorId: subject,
    occurredAt: now,
    type: input.action === 'check-in' ? 'activity.checked-in' : 'activity.checked-out',
    ...(decision.action === 'check-out' &&
      access.affiliation && {
        checkout: {
          ...access.affiliation,
          ownerGeneration: access.ownerGeneration,
          checkedInAt: decision.session.checkedInAt,
          checkedOutAt: decision.checkedOutAt,
        },
      }),
    sessionId: decision.action === 'check-out' ? decision.session.id : eventId,
  }

  await source.record(event, {
    ownerGeneration: intent.ownerGeneration,
    fingerprint: intent.fingerprint,
  })
  return { status: 'ok', event } as const
}
