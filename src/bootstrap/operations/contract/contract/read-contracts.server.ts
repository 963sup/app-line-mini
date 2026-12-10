import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../../repository/access.server.ts'
import { firestoreContracts } from '../../../dependencies/contract/firestore/contract.server.ts'
import { readContracts } from '../../../../contexts/contract/contracts/application.ts'

export async function readContractsForActor(
  actor: { subject: string },
  query: { subject: string; repositoryId: string; contractId?: string },
) {
  if (actor.subject !== query.subject) return { status: 'forbidden' } as const
  const db = adminFirestore()
  if (!(await firestoreRepositoryScope(actor.subject, query.repositoryId)))
    return { status: 'not-found' } as const
  return readContracts(
    query.contractId,
    firestoreContracts(db).reader(query.repositoryId, actor.subject),
  )
}
