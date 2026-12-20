import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import type { ResolveWriteOwner } from '../ports/outbound/repository-manage-repository.out-port.ts'
import type {
  Transfer,
  TransferIntent,
} from '../ports/outbound/repository-transfer-repository.out-port.ts'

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

/** Check both owners independently for each transfer, including replays. */
export async function authorizeRepositoryTransfer(
  subject: string,
  intent: TransferIntent,
  resolve: ResolveWriteOwner,
  write: Transfer,
) {
  if (!matchesRequiredSubject(subject, intent.subject)) return { status: 'forbidden' } as const
  const manage = (id: string) => resolve(subject, id === subject ? undefined : id)
  const [source, destination] = await Promise.all([
    manage(intent.sourceOwnerId),
    manage(intent.destinationOwnerId),
  ])
  return transferRepository(subject, intent, source, destination, write)
}
