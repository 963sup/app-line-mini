import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { resolveResourceWriteOwner } from '../../iam/resource-owner-access.server.ts'
import { transferRepository } from '../../../../contexts/repository/contracts/application.ts'
import type { TransferIntent } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'

export async function transferRepositoryForActor(actor: Principal, intent: TransferIntent) {
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  const manage = (owner: string) =>
    resolveResourceWriteOwner(actor.subject, owner === actor.subject ? undefined : owner)
  const [source, destination] = await Promise.all([
    manage(intent.sourceOwnerId),
    manage(intent.destinationOwnerId),
  ])
  return transferRepository(
    actor.subject,
    intent,
    source,
    destination,
    firestoreRepositories(adminFirestore()).transfer,
  )
}
