/** A matching receipt remains successful after archive, but archive blocks new attendance. */
export function attendanceReceiptStatus(
  intent: { action: 'check-in' | 'check-out'; requestedSession: string | null },
  existing: { action: unknown; requestedSession: unknown } | undefined,
  archived: boolean,
) {
  if (existing)
    return existing.action === intent.action &&
      existing.requestedSession === intent.requestedSession
      ? 'ok'
      : 'conflict'
  if (archived) return 'conflict'
}
