/** Equal or older webhook events cannot reopen consumed proof or roll back the last Bot departure. */
export function advancesGroupEvidence(previous: unknown, observedAt: number) {
  return typeof previous !== 'number' || previous < observedAt
}

export function canConsumeGroupLookup(
  used: unknown,
  capturedAt: unknown,
  now: number,
): capturedAt is number {
  return (
    (used === undefined || used === false) &&
    typeof capturedAt === 'number' &&
    capturedAt <= now &&
    capturedAt > now - 10 * 60_000
  )
}

/** Departure at the lookup instant invalidates that proof as well. */
export function hasRemainedPresentSinceLookup(departedAt: unknown, capturedAt: number) {
  return (
    Number.isFinite(capturedAt) &&
    (departedAt === undefined ||
      (typeof departedAt === 'number' && Number.isFinite(departedAt) && departedAt < capturedAt))
  )
}
