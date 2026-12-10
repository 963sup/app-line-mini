import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { setNoticeState } from '../../../../contexts/notification/contracts/application.ts'
import { firestoreInbox } from '../../../dependencies/notification/firestore/inbox.server.ts'
import type { NoticeState } from '../../../../contexts/notification/contracts/application.ts'
export async function setNoticeStateForActor(
  actor: { subject: string },
  intent: { subject: string } & NoticeState,
) {
  if (actor.subject !== intent.subject) return { status: 'forbidden' } as const
  return setNoticeState(intent, firestoreInbox(adminFirestore(), actor.subject).set)
}
