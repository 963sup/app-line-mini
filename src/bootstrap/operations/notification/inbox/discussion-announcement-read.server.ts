import type { Principal } from '../../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/integrations/firebase/admin/firestore/unit-of-work.server.ts'
import { discussionAnnouncementReceipt } from '../../../../infrastructure/persistence/notification/firestore/announcement-read.server.ts'
import { readPublishedDiscussionAnnouncement } from '../../../dependencies/repository/firestore/discussions.server.ts'
import { markVisibleAnnouncementRead } from '../../../../contexts/notification/contracts/application.ts'
import type { DiscussionAnnouncementReadInput } from '../../../../contexts/notification/contracts/operations/inbox/discussion-announcement-read.contract.ts'

/** A recipient may mark only the exact currently authorized publication and ownership generation. */
export function discussionAnnouncementReadForActor(
  actor: Principal,
  input: DiscussionAnnouncementReadInput,
  work = firestoreUnitOfWork(),
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return work.run(async (scope) => {
    const record = await readPublishedDiscussionAnnouncement(
      scope,
      actor.subject,
      input.repositoryId,
      input.discussionId,
    )
    if (!record) return { status: 'not-found' } as const
    if (record.ownerGeneration !== input.ownerGeneration || record.version !== input.version)
      return { status: 'conflict' } as const
    const receipt = discussionAnnouncementReceipt(scope, actor.subject, record)
    if (input.action === 'mark') {
      const result = await markVisibleAnnouncementRead(
        input.version,
        async () => ({ status: 'ok', record }),
        receipt,
      )
      if (result.status !== 'ok') return { status: 'conflict' } as const
      return { status: 'ok', read: true } as const
    }
    return { status: 'ok', read: (await receipt.read()) === record.version } as const
  })
}
