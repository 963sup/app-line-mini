import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { execute } from '../application/queries/read-inbox.ts'
import { firestoreInbox } from '../adapters/out/firestore-inbox.server.ts'

export async function perform(actor: { subject: string }, intent: { subject: string }) {
  if (actor.subject !== intent.subject) return { status: 'forbidden' } as const
  return execute(firestoreInbox(identityFirestore(), actor.subject).read)
}
