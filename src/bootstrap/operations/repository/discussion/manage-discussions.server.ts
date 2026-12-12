import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../access.server.ts'
import { manageDiscussions } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreDiscussions } from '../../../dependencies/repository/firestore/discussions.server.ts'
import { repositoryEventBus } from '../../../events/repository-event-bus.server.ts'
import type { DiscussionCommand } from '../../../../contexts/repository/contracts/application.ts'
export async function manageDiscussionsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & DiscussionCommand,
) {
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  const db = adminFirestore()
  const access = await firestoreRepositoryScope(actor.subject, intent.repositoryId)
  if (!access) return { status: 'not-found' } as const
  return manageDiscussions(
    access.canManage,
    intent,
    firestoreDiscussions(
      db,
      {
        ...access,
        repositoryId: intent.repositoryId,
        subject: actor.subject,
      },
      repositoryEventBus(),
    ).submit,
  )
}
