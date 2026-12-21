import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import type { InboxFilter } from '../../../../contexts/communication/contracts/notification-public.api.ts'

import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readInbox } from '../../../../contexts/communication/contracts/notification-application.api.ts'
import { firestoreInbox } from '../../../dependencies/repository/firestore/repository-inbox.server.ts'

export async function readInboxForActor(
  actor: Principal,
  intent: { subject: string } & InboxFilter,
) {
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  return readInbox(firestoreInbox(adminFirestore(), actor.subject).read, intent)
}
