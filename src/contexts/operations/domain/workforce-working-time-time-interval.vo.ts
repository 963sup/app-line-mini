/** Half-open instants in Unix milliseconds. An open observation has no duration yet. */
type Interval = Readonly<{ from: number; until?: number }>
type Segment = { from: number; until: number }

export function isParticipationTime(time: number) {
  return Number.isSafeInteger(time) && time >= 0 && time <= 8.64e15
}

export function intervalDuration({ from, until }: Interval) {
  if (
    !isParticipationTime(from) ||
    until === undefined ||
    !isParticipationTime(until) ||
    until < from
  )
    return undefined
  return until - from
}

/** Callers select one subject and scope, exclusions and exact cut instants (e.g. local midnight).
 * No calendar, rest deduction or wage policy is implied by observation types.
 */
export function partitionIntervals(
  observations: ReadonlyArray<Interval>,
  operation: 'union' | 'intersection' | 'difference',
  other: ReadonlyArray<Interval> = [],
  cuts: ReadonlyArray<number> = [],
) {
  const changes = new Map<number, { left: number; right: number }>()
  function at(time: number) {
    let change = changes.get(time)
    if (!change) {
      change = { left: 0, right: 0 }
      changes.set(time, change)
    }
    return change
  }
  for (const side of ['left', 'right'] as const) {
    for (const interval of side === 'left' ? observations : other) {
      if (interval.until === undefined || intervalDuration(interval) === undefined)
        return { status: 'invalid' } as const
      at(interval.from)[side]++
      at(interval.until)[side]--
    }
  }
  const boundaries = new Set(cuts)
  for (const cut of boundaries) {
    if (!isParticipationTime(cut)) return { status: 'invalid' } as const
    at(cut)
  }
  const segments: Array<Segment> = []
  let left = 0,
    right = 0,
    durationMs = 0
  let previous = 0
  // Counts describe [previous, time) before applying all changes at this instant.
  for (const [time, delta] of [...changes].sort(([a], [b]) => a - b)) {
    const included =
      operation === 'union'
        ? left || right
        : operation === 'intersection'
          ? left && right
          : left && !right
    if (included) {
      const last = segments.at(-1)
      if (last?.until === previous && !boundaries.has(previous)) last.until = time
      else segments.push({ from: previous, until: time })
      durationMs += time - previous
    }
    left += delta.left
    right += delta.right
    previous = time
  }
  return { status: 'ok', segments, durationMs } as const
}
