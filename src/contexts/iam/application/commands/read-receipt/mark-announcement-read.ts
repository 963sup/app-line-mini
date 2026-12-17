/**
 * Mark the exact currently visible announcement version. The read and receipt ports must share a transaction.
 * An old client version or withdrawn source never writes a receipt.
 */
export async function markVisibleAnnouncementRead(
  version: number,
  readSource: () => Promise<
    | { status: 'ok'; record?: { version: number } }
    | { status: 'not-found' | 'forbidden' | 'conflict' | 'invalid' }
  >,
  receipt: { read: () => Promise<number | undefined>; mark: (version: number) => void },
) {
  const current = await readSource()
  if (current.status !== 'ok' || !current.record) return current
  if (current.record.version !== version) return { status: 'conflict' } as const
  if ((await receipt.read()) !== version) receipt.mark(version)
  return { status: 'ok' } as const
}
