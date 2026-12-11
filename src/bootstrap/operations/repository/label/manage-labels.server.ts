import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../access.server.ts'
import { manageLabels } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/classifications.server.ts'
import type { LabelWrite } from '../../../../contexts/repository/contracts/application.ts'
export async function manageLabelsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & LabelWrite,
) {
  if (!matchesRequiredSubject(actor.subject, intent.subject))
    return { status: 'forbidden' } as const
  const db = adminFirestore()
  const access = await firestoreRepositoryScope(actor.subject, intent.repositoryId)
  if (!access) return { status: 'not-found' } as const
  return manageLabels(
    access.canManage,
    intent,
    firestoreClassifications(db, {
      ...access,
      repositoryId: intent.repositoryId,
      subject: actor.subject,
    }).saveLabel,
  )
}
