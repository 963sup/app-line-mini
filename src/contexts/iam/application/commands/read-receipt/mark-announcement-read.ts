type Receipt = { read: () => Promise<number | undefined>; mark: (version: number) => void }

async function markIfChanged(receipt: Receipt, version: number) {
  if ((await receipt.read()) !== version) receipt.mark(version)
}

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
  receipt: Receipt,
) {
  const current = await readSource()
  if (current.status !== 'ok') return current
  if (!current.record) return { status: 'ok' } as const
  if (current.record.version !== version) return { status: 'conflict' } as const
  await markIfChanged(receipt, version)
  return { status: 'ok' } as const
}

type Publication = {
  id: string
  ownerId: string
  repositoryId: string
  ownerGeneration: number
  version: number
}

/** A receipt must match the currently authorized publication, including its ownership generation. */
export async function discussionAnnouncementRead(
  input: { action: 'read' | 'mark'; ownerGeneration: number; version: number },
  readSource: () => Promise<Publication | undefined>,
  receiptFor: (publication: Publication) => Receipt,
) {
  const record = await readSource()
  if (!record) return { status: 'not-found' } as const
  if (record.ownerGeneration !== input.ownerGeneration || record.version !== input.version)
    return { status: 'conflict' } as const
  const receipt = receiptFor(record)
  if (input.action === 'mark') {
    await markIfChanged(receipt, record.version)
    return { status: 'ok', read: true } as const
  }
  return { status: 'ok', read: (await receipt.read()) === record.version } as const
}
