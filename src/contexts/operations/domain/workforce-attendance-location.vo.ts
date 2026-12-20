import type { ActivityLocation } from './workforce-attendance-participation.aggregate.ts'

/** New observations only. A previously accepted receipt survives network delays. */
export function validObservation(
  point: ActivityLocation | null | undefined,
  now: number,
): point is ActivityLocation {
  if (!point) return false
  const { latitude, longitude, accuracy, capturedAt } = point
  return (
    Number.isFinite(latitude) &&
    Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180 &&
    Number.isFinite(accuracy) &&
    accuracy >= 0 &&
    Number.isSafeInteger(capturedAt) &&
    capturedAt > 0 &&
    capturedAt >= now - 120000 &&
    capturedAt <= now + 30000
  )
}
