import type { AdminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreFiles as sourceFirestoreFiles } from '../../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-files.server.ts'
import { firestoreRepositories } from '../../repository/firestore/repository-main.server.ts'

export function firestoreFiles(db: AdminFirestore) {
  return sourceFirestoreFiles(firestoreRepositories, db)
}
