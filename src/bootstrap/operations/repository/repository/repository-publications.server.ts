import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'
import { publicationStore } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-publications.server.ts'

export function publicationsForActor(
  actor: Principal,
  scope: Parameters<typeof publicationStore>[3],
  kind: Parameters<typeof publicationStore>[4],
  command?: Parameters<typeof publicationStore>[5],
) {
  return publicationStore(
    firestoreRepositories,
    adminFirestore(),
    actor.subject,
    scope,
    kind,
    command,
  )
}
