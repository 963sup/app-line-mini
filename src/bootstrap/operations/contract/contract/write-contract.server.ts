import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../../repository/access.server.ts'
import { firestoreContracts } from '../../../dependencies/contract/firestore/contract.server.ts'
import { writeContract } from '../../../../contexts/contract/contracts/application.ts'
import type { ContractWriteIntent } from '../../../../contexts/contract/contracts/application.ts'

export async function writeContractForActor(
  { subject }: Principal,
  { repositoryId, ...intent }: ContractWriteIntent & { repositoryId: string },
) {
  const db = adminFirestore()
  const access = await firestoreRepositoryScope(subject, repositoryId)
  if (!access) return { status: 'not-found' } as const
  return writeContract(
    intent,
    access.canManage,
    firestoreContracts(db).writer({
      repositoryId,
      ownerId: access.ownerId,
      ownerVersion: access.ownerVersion,
      subject,
    }),
  )
}
