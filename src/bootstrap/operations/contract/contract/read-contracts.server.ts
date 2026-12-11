import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreContracts } from '../../../dependencies/contract/firestore/contract.server.ts'
import { readContracts } from '../../../../contexts/contract/contracts/application.ts'

export async function readContractsForActor(
  actor: Principal,
  query: { subject: string; repositoryId: string; contractId?: string },
) {
  if (!matchesRequiredSubject(actor.subject, query.subject)) return { status: 'forbidden' } as const
  return readContracts(
    query.contractId,
    firestoreContracts(adminFirestore()).reader(query.repositoryId, actor.subject),
  )
}
