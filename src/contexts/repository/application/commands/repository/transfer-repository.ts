import type { TransferIntent, Transfer } from '../../ports/out/repository/transfer-repository.ts'

export async function transferRepository(
  subject: string,
  intent: TransferIntent,
  source: { version?: number } | undefined,
  destination: { version?: number } | undefined,
  transfer: Transfer,
) {
  if (subject !== intent.subject || !source || !destination) return { status: 'forbidden' } as const
  if (intent.sourceOwnerId === intent.destinationOwnerId) return { status: 'invalid' } as const
  return (await transfer(intent, source.version ?? null, destination.version ?? null))
    ? ({ status: 'ok' } as const)
    : ({ status: 'conflict' } as const)
}
