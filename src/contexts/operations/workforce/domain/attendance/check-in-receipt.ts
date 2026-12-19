import type { ActivityLocation, ParticipationIntent } from './participation.ts'

/**
 * Preserve the ordered replay identity for both MINI App and group commands.
 * The adapter supplies the persisted encoding. Owner generation is checked separately.
 */
export function checkInReceiptIntent(
  input: ParticipationIntent & {
    expectedMovementId?: string
    location?: ActivityLocation | null
    destination?: { ownerId: string; repositoryId: string; ownerGeneration: number }
  },
  ownerGeneration: number,
  fingerprint: (parts: ReadonlyArray<string | number | null>) => string,
) {
  const requestedSession = input.action === 'check-out' ? (input.sessionId ?? null) : null
  return {
    action: input.action,
    requestedSession,
    ownerGeneration,
    fingerprint: fingerprint([
      input.action,
      requestedSession,
      'requestedAt' in input ? (input.requestedAt ?? null) : null,
      input.location?.latitude ?? null,
      input.location?.longitude ?? null,
      input.location?.accuracy ?? null,
      input.location?.capturedAt ?? null,
      ...(input.expectedMovementId ? ['arrival', input.expectedMovementId] : []),
      ...(input.destination
        ? [
            'movement',
            input.destination.ownerId,
            input.destination.repositoryId,
            input.destination.ownerGeneration,
          ]
        : []),
    ]),
  }
}

/** Compare only the accepted intent. Historical receipts lack a fingerprint; do not invent one. */
export function checkInReceiptStatus(
  intent: ReturnType<typeof checkInReceiptIntent>,
  existing:
    | {
        action?: unknown
        requestedSession?: unknown
        ownerGeneration?: unknown
        fingerprint?: unknown
      }
    | undefined,
) {
  if (!existing) return
  if ((existing.ownerGeneration ?? 0) !== intent.ownerGeneration) return 'conflict'
  const matches =
    existing.fingerprint === undefined
      ? existing.action === intent.action && existing.requestedSession === intent.requestedSession
      : existing.fingerprint === intent.fingerprint
  return matches ? 'ok' : 'conflict'
}
