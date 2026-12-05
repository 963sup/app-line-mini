import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { firestoreRepositoryScope } from './access.server.ts'
import { execute } from '../application/commands/manage-milestones.ts'
import { firestoreClassifications } from '../adapters/out/firestore-classifications.server.ts'
import type { MilestoneWrite } from '../application/ports/out/manage-milestones.ts'
export async function perform(
  actor: { subject: string },
  intent: { subject: string; repositoryId: string } & MilestoneWrite,
) {
  if (actor.subject !== intent.subject) return { status: 'forbidden' } as const
  const db = identityFirestore()
  const access = await firestoreRepositoryScope(actor.subject, intent.repositoryId)
  if (!access) return { status: 'not-found' } as const
  return execute(
    access.canManage,
    intent,
    firestoreClassifications(db, { ...access, repositoryId: intent.repositoryId, subject: actor.subject }).saveMilestone,
  )
}
