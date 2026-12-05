import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { execute } from '../application/commands/set-notice-state.ts'
import { firestoreInbox } from '../adapters/out/firestore-inbox.server.ts'
import type { NoticeState } from '../application/ports/out/set-notice-state.ts'
export async function perform(
  actor: { subject: string },
  intent: { subject: string } & NoticeState,
) {
  if (actor.subject !== intent.subject) return { status: 'forbidden' } as const
  return execute(intent, firestoreInbox(identityFirestore(), actor.subject).set)
}
