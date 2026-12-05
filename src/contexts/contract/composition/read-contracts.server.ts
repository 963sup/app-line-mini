import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositoryScope } from '../../repository/composition/access.server.ts'
import { firestoreContracts } from '../adapters/out/firestore-contract.server.ts'
import { execute } from '../application/queries/read-contracts.ts'

export async function perform(
  actor: { subject: string },
  query: { subject: string; repositoryId: string; contractId?: string },
) {
  if (actor.subject !== query.subject) return { status: 'forbidden' } as const
  const db = identityFirestore()
  if (!(await firestoreRepositoryScope(actor.subject, query.repositoryId)))
    return { status: 'not-found' } as const
  return execute(query.contractId, firestoreContracts(db).reader(query.repositoryId, actor.subject))
}
