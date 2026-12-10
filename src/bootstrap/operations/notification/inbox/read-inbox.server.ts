import type { InboxFilter } from '../../../../contexts/notification/contracts/index.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { readInbox } from '../../../../contexts/notification/contracts/application.ts'
import { firestoreInbox } from '../../../dependencies/notification/firestore/inbox.server.ts'

export async function readInboxForActor(
  actor: { subject: string },
  intent: { subject: string } & InboxFilter,
) {
  if (actor.subject !== intent.subject) return { status: 'forbidden' } as const
  return readInbox(firestoreInbox(adminFirestore(), actor.subject).read, intent)
}
