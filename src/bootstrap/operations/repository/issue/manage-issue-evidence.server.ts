import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../access.server.ts'
import { issueEvidenceWriter } from '../../../dependencies/repository/firestore/issue-evidence.server.ts'
import { manageIssueEvidence } from '../../../../contexts/repository/contracts/application.ts'
import type { EvidenceReference } from '../../../../contexts/repository/contracts/application.ts'

export async function manageIssueEvidenceForActor(
  { subject }: Principal,
  {
    subject: expectedSubject,
    repositoryId,
    ...intent
  }: EvidenceReference & { subject: string; repositoryId: string },
) {
  if (expectedSubject !== subject) return { status: 'forbidden' } as const
  const db = adminFirestore()
  const access = await firestoreRepositoryScope(subject, repositoryId)
  if (!access) return { status: 'not-found' } as const
  return manageIssueEvidence(
    intent,
    access.canManage,
    issueEvidenceWriter(db, {
      repositoryId,
      ownerId: access.ownerId,
      ownerVersion: access.ownerVersion,
      subject,
    }),
  )
}
