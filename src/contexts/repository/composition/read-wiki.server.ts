import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositoryScope } from './access.server.ts'
import { execute } from '../application/queries/read-wiki.ts'
import { firestoreWiki } from '../adapters/out/firestore-wiki.server.ts'
export async function perform(
  actor: { subject: string },
  intent: { subject: string; repositoryId: string } & { slug?: string; version?: number },
) {
  if (actor.subject !== intent.subject) return { status: 'forbidden' } as const
  const db = identityFirestore()
  const access = await firestoreRepositoryScope(actor.subject, intent.repositoryId)
  if (!access) return { status: 'not-found' } as const
  return execute(firestoreWiki(db, { ...access, repositoryId: intent.repositoryId, subject: actor.subject }).reader, intent.slug, intent.version)
}
