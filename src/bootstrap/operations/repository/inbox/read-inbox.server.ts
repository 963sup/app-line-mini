import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import type { InboxFilter } from '../../../../contexts/communication/contracts/notification-public.api.ts'

import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { readInbox } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreInbox } from '../../../dependencies/repository/firestore/inbox.server.ts'

export async function readInboxForActor(
  actor: Principal,
  intent: { subject: string } & InboxFilter,
) {
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  return readInbox(firestoreInbox(adminFirestore(), actor.subject).read, intent)
}
