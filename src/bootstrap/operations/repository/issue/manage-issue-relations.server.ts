import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreRepositoryScope } from '../access.server.ts'
import { firestoreRelations } from '../../../dependencies/repository/firestore/relations.server.ts'
import { changeIssueRelation } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { RelationIntent } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export async function manageIssueRelationsForActor(
  actor: Principal,
  intent: RelationIntent & { subject: string; repositoryId: string },
) {
  return changeIssueRelation(actor.subject, intent, firestoreRepositoryScope, (...args) =>
    firestoreRelations(adminFirestore())(...args),
  )
}
