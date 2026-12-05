import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositoryScope } from '../../repository/composition/access.server.ts'
import { firestoreContracts } from '../adapters/out/firestore-contract.server.ts'
import { execute } from '../application/commands/write-contract.ts'
import type { ContractWriteIntent } from '../domain/contract.ts'

export async function perform(
  { subject }: { subject: string },
  { repositoryId, ...intent }: ContractWriteIntent & { repositoryId: string },
) {
  const db = identityFirestore()
  const access = await firestoreRepositoryScope(subject, repositoryId)
  if (!access) return { status: 'not-found' } as const
  return execute(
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
