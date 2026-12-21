import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { discussionAnnouncementReceipt } from '../../../../contexts/communication/adapters/outbound/persistence/notification/firestore/notification-announcement-read.server.ts'
import { readPublishedDiscussionAnnouncement } from '../../../dependencies/repository/firestore/repository-discussions.server.ts'
import { discussionAnnouncementRead } from '../../../../contexts/communication/contracts/notification-application.api.ts'

import type { DiscussionAnnouncementReadInput } from '../../../../contexts/communication/contracts/notification-read-receipt-discussion-announcement-read.contract.ts'

/** A recipient may mark only the exact currently authorized publication and ownership generation. */
export function discussionAnnouncementReadForActor(
  actor: Principal,
  input: DiscussionAnnouncementReadInput,
  work = firestoreUnitOfWork(),
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return work.run((scope) =>
    discussionAnnouncementRead(
      input,
      () =>
        readPublishedDiscussionAnnouncement(
          scope,
          actor.subject,
          input.repositoryId,
          input.discussionId,
        ),
      (record) => discussionAnnouncementReceipt(scope, actor.subject, record),
    ),
  )
}
