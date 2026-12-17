import type { Access, ActivityWrite, CheckInOutEvent } from '../../../contracts/index.ts'
import type { ParticipationCommand } from '../../ports/out/human/participation.ts'
import { activeParticipation } from '../../queries/human/active-participation.ts'
import { checkInOutDecision } from '../../../domain/human/participation.ts'
import { checkGeofence } from '../../../domain/human/check-geofence.ts'
import {
  checkInReceiptIntent,
  checkInReceiptStatus,
} from '../../../domain/human/check-in-receipt.ts'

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

  const { radius, distance } = await source.site()
  if (radius !== undefined) {
    const status = checkGeofence(radius, distance, input.location?.accuracy ?? 0)
    if (status) return { status } as const
  }
  const pointed = await activeParticipation(source, subject, input, access)
  const decision = checkInOutDecision(pointed, input, now)
  if (decision.status !== 'ok') return { status: decision.status } as const
  if (decision.action === 'check-in') {
    await source.start(
      {
        id: eventId,
        subject,
        checkedInAt: now,
        ownerGeneration: access.ownerGeneration,
        checkInLocation: input.location ?? null,
      },
      { ownerId, repositoryId, sessionId: eventId, ownerGeneration: access.ownerGeneration },
    )
  } else {
    source.finish(decision.session.id, {
      checkedOutAt: decision.checkedOutAt,
      checkOutLocation: input.location ?? null,
    })
  }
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
