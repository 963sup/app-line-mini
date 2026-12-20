type Permission =
  | { kind: 'diagnostic'; reserved: boolean }
  | {
      kind: 'notification'
      authorized: boolean
      reserved: boolean
      sendBefore: number
      clock: () => number
    }

/** Dispatch once after durable reservation. A diagnostic receipt never authorizes a notification.
 * Providers own retry semantics. An uncertain send cannot select a different channel. */
export async function dispatchIfCurrent(permission: Permission, send: () => Promise<unknown>) {
  if (!permission.reserved) return 'stopped' as const
  if (permission.kind === 'notification') {
    if (
      !permission.authorized ||
      !Number.isFinite(permission.sendBefore) ||
      !(permission.clock() < permission.sendBefore)
    )
      return 'stopped' as const
  }
  await send()
  return 'accepted' as const
}
