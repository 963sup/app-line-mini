/** The measured execution of one internal event delivery, not a user-facing runner job. */
export type DeliveryAttempt = Readonly<{
  id: string
  repositoryId: string
  eventId: string
  workflow: string
  startedAt: number
  triggeredAt: number
  outcome: 'success' | 'delivery-error'
  observedAt: number
}>

export type AttemptObservation = Readonly<{
  id: string
  startedAt: number
  outcome: DeliveryAttempt['outcome']
  observedAt: number
}>

export function createDeliveryAttempt(input: DeliveryAttempt): DeliveryAttempt | undefined {
  if (
    ![input.id, input.repositoryId, input.eventId, input.workflow].every((value) => value.trim()) ||
    ![input.startedAt, input.triggeredAt, input.observedAt].every(
      (value) => Number.isSafeInteger(value) && value >= 0,
    ) ||
    input.observedAt < input.startedAt ||
    input.startedAt < input.triggeredAt ||
    !['success', 'delivery-error'].includes(input.outcome)
  )
    return
  return Object.freeze({ ...input })
}

export type MeasuredDeliveryAttempt = DeliveryAttempt & Readonly<{ persistedAt: number }>

/** Success duration ends at the durable transaction timestamp; failure ends when the caller observed the error. */
export function summarizeDeliveryAttempts(
  attempts: ReadonlyArray<MeasuredDeliveryAttempt>,
  from: number,
  until: number,
) {
  const rows = attempts.filter((a) => a.startedAt >= from && a.startedAt < until)
  const successes = rows.filter((a) => a.outcome === 'success').length
  const errors = rows.length - successes
  const durations = rows
    .map((a) => (a.outcome === 'success' ? a.persistedAt : a.observedAt) - a.startedAt)
    .filter((n) => Number.isFinite(n) && n >= 0)
  return {
    attempts: rows.length,
    successes,
    errors,
    errorMs: rows
      .filter((a) => a.outcome === 'delivery-error')
      .reduce((sum, a) => sum + a.observedAt - a.startedAt, 0),
    errorRate: rows.length ? errors / rows.length : null,
    measured: durations.length,
    totalMs: durations.reduce((sum, n) => sum + n, 0),
    averageMs: durations.length
      ? durations.reduce((sum, n) => sum + n, 0) / durations.length
      : null,
  }
}
