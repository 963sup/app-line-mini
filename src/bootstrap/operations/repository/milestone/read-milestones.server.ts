import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../access.server.ts'
import { readMilestones } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/classifications.server.ts'
export async function readMilestonesForActor(
  actor: { subject: string },
  intent: { subject: string; repositoryId: string } & { issueId?: string },
) {
  if (actor.subject !== intent.subject) return { status: 'forbidden' } as const
  const db = adminFirestore()
  const access = await firestoreRepositoryScope(actor.subject, intent.repositoryId)
  if (!access) return { status: 'not-found' } as const
  return readMilestones(
    firestoreClassifications(db, {
      ...access,
      repositoryId: intent.repositoryId,
      subject: actor.subject,
    }).listMilestones,
    intent.issueId,
  )
}
