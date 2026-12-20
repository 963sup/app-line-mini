import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreRepositoryScope } from '../repository-access.server.ts'
import { firestoreRelations } from '../../../dependencies/repository/firestore/repository-relations.server.ts'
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
