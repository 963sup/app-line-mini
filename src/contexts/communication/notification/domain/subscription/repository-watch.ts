export const watchKinds = ['issue', 'pull', 'discussion'] as const
export type WatchKind = (typeof watchKinds)[number]
export type WatchPolicy =
  | { mode: 'participating' }
  | { mode: 'all' }
  | { mode: 'custom'; kinds: Array<WatchKind> }
  | { mode: 'legacy-closures' }
export type ActiveWatch = { since: number; policy: Exclude<WatchPolicy, { mode: 'participating' }> }
export type WatchChange = boolean | WatchPolicy

/** Legacy subscriptions never silently expand to new notification categories. */
export function legacyWatch(since: number): ActiveWatch {
  return { since, policy: { mode: 'legacy-closures' } }
}

/** Current policy change starts a new window; replay retains the original start. */
export function changeWatch(
  current: ActiveWatch | undefined,
  change: WatchChange | undefined,
  now: number,
): ActiveWatch | undefined {
  if (change === undefined) return current
  if (change === false || (typeof change !== 'boolean' && change.mode === 'participating'))
    return undefined
  if (change === true) return current ?? legacyWatch(now)
  const policy =
    change.mode === 'custom'
      ? { mode: 'custom' as const, kinds: watchKinds.filter((kind) => change.kinds.includes(kind)) }
      : change
  if (policy.mode === 'custom' && !policy.kinds.length) return undefined
  if (
    current?.policy.mode === policy.mode &&
    (policy.mode !== 'custom' ||
      (current.policy.mode === 'custom' && current.policy.kinds.join() === policy.kinds.join()))
  )
    return current
  return { since: now, policy }
}

export function watchesActivity(
  watch: ActiveWatch | undefined,
  kind: WatchKind,
  type: string,
  occurredAt: number,
) {
  return (
    !!watch &&
    watch.since <= occurredAt &&
    (watch.policy.mode === 'all' ||
      (watch.policy.mode === 'custom' && watch.policy.kinds.includes(kind)) ||
      (watch.policy.mode === 'legacy-closures' && type === 'issue.closed'))
  )
}
