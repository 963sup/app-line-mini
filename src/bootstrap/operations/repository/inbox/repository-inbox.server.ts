import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import type { InboxFilter } from '../../../../contexts/communication/contracts/notification-public.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  readInbox,
  setNoticeState,
} from '../../../../contexts/communication/contracts/notification-application.api.ts'
import { firestoreInbox } from '../../../dependencies/repository/firestore/repository-inbox.server.ts'
import type { NoticeState } from '../../../../contexts/communication/contracts/notification-application.api.ts'

export async function readInboxForActor(
  actor: Principal,
  intent: { subject: string } & InboxFilter,
) {
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  return readInbox(firestoreInbox(adminFirestore(), actor.subject).read, intent)
}

/** Use the current principal's inbox and a fixed cutoff across transaction retries. */
export function markNotificationsReadForActor(
  actor: Principal,
  scope: { ownerId: string; repositoryId: string },
  through: number,
) {
  return firestoreInbox(adminFirestore(), actor.subject).markRead(
    scope.ownerId,
    scope.repositoryId,
    through,
  )
}

export async function setNoticeStateForActor(
  actor: Principal,
  intent: { subject: string } & NoticeState,
) {
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  return setNoticeState(intent, firestoreInbox(adminFirestore(), actor.subject).set)
}
