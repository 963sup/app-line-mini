import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { setNoticeState } from '../../../../contexts/communication/notification/contracts/application.ts'
import { firestoreInbox } from '../../../dependencies/repository/firestore/inbox.server.ts'
import type { NoticeState } from '../../../../contexts/communication/notification/contracts/application.ts'

export async function setNoticeStateForActor(
  actor: Principal,
  intent: { subject: string } & NoticeState,
) {
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  return setNoticeState(intent, firestoreInbox(adminFirestore(), actor.subject).set)
}
