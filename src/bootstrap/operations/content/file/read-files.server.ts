import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreFiles } from '../../../dependencies/content/firestore/files.server.ts'
import { readFiles } from '../../../../contexts/operations/contracts/resource-application.api.ts'

export async function readFilesForActor(
  actor: Principal,
  query: { repositoryId: string; subject: string; fileId?: string },
) {
  if (!matchesRequiredSubject(actor.subject, query.subject)) return { status: 'forbidden' } as const
  return readFiles(
    query.fileId,
    firestoreFiles(adminFirestore()).reader(query.repositoryId, actor.subject),
  )
}
