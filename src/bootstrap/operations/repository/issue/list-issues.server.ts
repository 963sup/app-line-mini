import { matchesExpectedSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { firestoreIssues } from '../../../dependencies/repository/firestore/issue.server.ts'
import { listIssues } from '../../../../contexts/repository/contracts/application.ts'

export async function listIssuesForActor(
  { subject }: Principal,
  {
    ownerId,
    repositoryId,
    expectedSubject,
    detailNumber,
  }: { ownerId: string; repositoryId: string; expectedSubject?: string; detailNumber?: number },
) {
  if (!matchesExpectedSubject(subject, expectedSubject)) return { status: 'forbidden' } as const
  const db = adminFirestore()
  const access = await firestoreRepositories(db).actorAccess(repositoryId, subject, ownerId)
  if (!access) return { status: 'not-found' } as const
  const result = await listIssues(repositoryId, access.canTriage, (id) =>
    firestoreIssues(db).list({ ...access, id, subject }, detailNumber),
  )
  if (detailNumber === undefined) return result
  const issues = result.issues.filter((issue) => issue.number === detailNumber)
  return issues.length ? { ...result, issues } : ({ status: 'not-found' } as const)
}
