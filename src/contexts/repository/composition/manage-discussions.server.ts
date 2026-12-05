import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositoryScope } from './access.server.ts'
import { execute } from '../application/commands/manage-discussions.ts'
import { firestoreDiscussions } from '../adapters/out/firestore-discussions.server.ts'
import type { DiscussionCommand } from '../application/ports/out/manage-discussions.ts'
export async function perform(
  actor: { subject: string },
  intent: { subject: string; repositoryId: string } & DiscussionCommand,
) {
  if (actor.subject !== intent.subject) return { status: 'forbidden' } as const
  const db = identityFirestore()
  const access = await firestoreRepositoryScope(actor.subject, intent.repositoryId)
  if (!access) return { status: 'not-found' } as const
  return execute(
    access.canManage,
    intent,
    firestoreDiscussions(db, { ...access, repositoryId: intent.repositoryId, subject: actor.subject }).submit,
  )
}
