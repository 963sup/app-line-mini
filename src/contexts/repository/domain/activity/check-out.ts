/** 依進行中指標選定本次異動的場次。同一人只能啟動一筆，具名簽退只可結束指定場次。 */
export function selectActivitySession(
  intent: { action: 'check-in' } | { action: 'check-out'; sessionId?: string },
  currentId: string | undefined,
) {
  if (intent.action === 'check-in') return currentId ? undefined : { action: 'start' as const }
  if (currentId && (intent.sessionId === undefined || intent.sessionId === currentId))
    return { action: 'finish' as const, sessionId: currentId }
}

/** 群組命令只能結束發訊當時已開始的場次；簽退時間最早為簽到時間。 */
export function checkOutTime(
  session: { subject: string; checkedInAt: number; checkedOutAt?: number } | undefined,
  subject: string,
  now: number,
  requestedAt?: number,
) {
  if (!session || session.subject !== subject || session.checkedOutAt !== undefined)
    return undefined
  if (requestedAt !== undefined && session.checkedInAt > requestedAt) return undefined
  return Math.max(now, session.checkedInAt)
}
