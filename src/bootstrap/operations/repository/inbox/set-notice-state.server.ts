import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { setNoticeState } from '../../../../contexts/communication/contracts/notification-application.api.ts'
import { firestoreInbox } from '../../../dependencies/repository/firestore/inbox.server.ts'
import type { NoticeState } from '../../../../contexts/communication/contracts/notification-application.api.ts'

export async function setNoticeStateForActor(
  actor: Principal,
  intent: { subject: string } & NoticeState,
) {
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  return setNoticeState(intent, firestoreInbox(adminFirestore(), actor.subject).set)
}
