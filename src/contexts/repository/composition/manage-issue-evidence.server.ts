import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositoryScope } from './access.server.ts'
import { firestoreDocuments } from '../adapters/out/firestore-documents.server.ts'
import { execute } from '../application/commands/manage-issue-evidence.ts'
import type { EvidenceReference } from '../application/ports/out/manage-issue-evidence.ts'

export async function perform(
  { subject }: { subject: string },
  {
    subject: expectedSubject,
    repositoryId,
    ...intent
  }: EvidenceReference & { subject: string; repositoryId: string },
) {
  if (expectedSubject !== subject) return { status: 'forbidden' } as const
  const db = identityFirestore()
  const access = await firestoreRepositoryScope(subject, repositoryId)
  if (!access) return { status: 'not-found' } as const
  return execute(
    intent,
    access.canManage,
    firestoreDocuments(db).evidenceWriter({
      repositoryId,
      ownerId: access.ownerId,
      ownerVersion: access.ownerVersion,
      subject,
    }),
  )
}
