import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreFiles } from '../../../dependencies/content/firestore/content-files.server.ts'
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
