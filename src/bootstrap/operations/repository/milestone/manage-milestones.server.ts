import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../access.server.ts'
import { manageMilestones } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/classifications.server.ts'
import type { MilestoneWrite } from '../../../../contexts/repository/contracts/application.ts'
export async function manageMilestonesForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & MilestoneWrite,
) {
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  const db = adminFirestore()
  const access = await firestoreRepositoryScope(actor.subject, intent.repositoryId)
  if (!access) return { status: 'not-found' } as const
  return manageMilestones(
    access.canManage,
    intent,
    firestoreClassifications(db, {
      ...access,
      repositoryId: intent.repositoryId,
      subject: actor.subject,
    }).saveMilestone,
  )
}
