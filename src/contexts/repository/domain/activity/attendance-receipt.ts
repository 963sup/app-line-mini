/** Compare only the accepted intent. Historical receipts lack a fingerprint; do not invent one. */
export function attendanceReceiptStatus(
  intent: {
    action: 'check-in' | 'check-out'
    requestedSession: string | null
    ownerGeneration: number
    fingerprint: string
  },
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
