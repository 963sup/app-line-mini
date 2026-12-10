import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { firestoreIssues } from '../../../dependencies/repository/firestore/issue.server.ts'
import { listIssues } from '../../../../contexts/repository/contracts/application.ts'

export async function listIssuesForActor(
  { subject }: { subject: string },
  {
    ownerId,
    repositoryId,
    expectedSubject,
    detailNumber,
  }: { ownerId: string; repositoryId: string; expectedSubject?: string; detailNumber?: number },
) {
  if (expectedSubject !== undefined && expectedSubject !== subject)
    return { status: 'forbidden' } as const
  const db = adminFirestore()
  const access = await firestoreRepositories(db).actorAccess(repositoryId, subject, ownerId)
  if (!access) return { status: 'not-found' }
  return listIssues(repositoryId, access.canTriage, (id) =>
    firestoreIssues(db).list({ ...access, id, subject }, detailNumber),
  )
}
