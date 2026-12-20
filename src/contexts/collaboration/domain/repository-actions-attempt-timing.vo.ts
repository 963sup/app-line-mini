/** Persisted milliseconds must be displayable as an ISO timestamp, including the epoch. */
export function isAttemptTime(at: unknown): at is number {
  return typeof at === 'number' && !Number.isNaN(new Date(at).getTime())
}

/** A valid start measures queue time even without a finish. Unknown durations stay absent. */
export function attemptTiming(queuedAt: number, startedAt?: number, completedAt?: number) {
  if (!isAttemptTime(queuedAt) || !isAttemptTime(startedAt) || startedAt < queuedAt) return
  const processingMs =
    isAttemptTime(completedAt) && completedAt >= startedAt ? completedAt - startedAt : undefined
  return { queueMs: startedAt - queuedAt, processingMs }
}
