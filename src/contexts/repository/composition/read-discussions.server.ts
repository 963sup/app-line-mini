import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositoryScope } from './access.server.ts'
import { execute } from '../application/queries/read-discussions.ts'
import { firestoreDiscussions } from '../adapters/out/firestore-discussions.server.ts'
export async function perform(
  actor: { subject: string },
  intent: { subject: string; repositoryId: string } & { number?: number },
) {
  if (actor.subject !== intent.subject) return { status: 'forbidden' } as const
  const db = identityFirestore()
  const access = await firestoreRepositoryScope(actor.subject, intent.repositoryId)
  if (!access) return { status: 'not-found' } as const
  return execute(firestoreDiscussions(db, { ...access, repositoryId: intent.repositoryId, subject: actor.subject }).reader, intent.number)
}
