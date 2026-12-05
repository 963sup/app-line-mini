import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreStars } from '../adapters/out/firestore-stars.server.ts'
import { execute } from '../application/queries/read-stars.ts'
export async function perform(
  actor: { subject: string },
  input: { subject: string; repositoryId?: string },
) {
  if (actor.subject !== input.subject) return { status: 'forbidden' } as const
  return execute(
    input.repositoryId,
    firestoreStars(identityFirestore(), actor.subject).reader,
  )
}
