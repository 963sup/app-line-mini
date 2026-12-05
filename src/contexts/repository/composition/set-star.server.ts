import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreStars } from '../adapters/out/firestore-stars.server.ts'
import { execute } from '../application/commands/set-star.ts'
export async function perform(
  actor: { subject: string },
  input: { subject: string; repositoryId: string; starred: boolean },
) {
  if (actor.subject !== input.subject) return { status: 'forbidden' } as const
  return execute(
    input.repositoryId,
    input.starred,
    firestoreStars(identityFirestore(), actor.subject).set,
  )
}
