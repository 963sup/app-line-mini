import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { workspaceWriteOwner } from '../../../composition/workspace-access.server.ts'
import { execute } from '../application/commands/transfer-repository.ts'
import type { TransferIntent } from '../application/ports/out/transfer-repository.ts'
import { firestoreRepositories } from '../adapters/out/firestore-repository.server.ts'

export async function perform(actor: { subject: string }, intent: TransferIntent) {
  if (actor.subject !== intent.subject) return { status: 'forbidden' } as const
  const manage = (owner: string) =>
    workspaceWriteOwner(actor.subject, owner === actor.subject ? undefined : owner)
  const [source, destination] = await Promise.all([
    manage(intent.sourceOwnerId),
    manage(intent.destinationOwnerId),
  ])
  return execute(actor.subject, intent, source, destination, firestoreRepositories(identityFirestore()).transfer)
}
