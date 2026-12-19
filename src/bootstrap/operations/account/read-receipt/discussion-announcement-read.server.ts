import type { Principal } from '../../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { discussionAnnouncementReceipt } from '../../../../infrastructure/persistence/repository/firestore/announcement-read.server.ts'
import { readPublishedDiscussionAnnouncement } from '../../../dependencies/repository/firestore/discussions.server.ts'
import { discussionAnnouncementRead } from '../../../../contexts/communication/notification/contracts/application.ts'

import type { DiscussionAnnouncementReadInput } from '../../../../contexts/communication/notification/contracts/operations/read-receipt/discussion-announcement-read.contract.ts'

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
