import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../../repository/access.server.ts'
import { firestoreContracts } from '../../../dependencies/contract/firestore/contract.server.ts'
import { manageIssueTraces } from '../../../../contexts/contract/contracts/application.ts'
import type { IssueTraceIntent } from '../../../../contexts/contract/contracts/application.ts'

export async function manageIssueTracesForActor(
  { subject }: Principal,
  {
    subject: expectedSubject,
    repositoryId,
    ...intent
  }: IssueTraceIntent & { subject: string; repositoryId: string },
) {
  if (expectedSubject !== subject) return { status: 'forbidden' } as const
  const db = adminFirestore()
  const access = await firestoreRepositoryScope(subject, repositoryId)
  if (!access) return { status: 'not-found' } as const
  return manageIssueTraces(
    intent,
    access.canManage,
    firestoreContracts(db).traceWriter({
      repositoryId,
      ownerId: access.ownerId,
      ownerVersion: access.ownerVersion,
      subject,
    }),
  )
}
