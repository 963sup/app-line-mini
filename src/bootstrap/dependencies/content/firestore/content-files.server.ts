import { firestoreFiles as sourceFirestoreFiles } from '../../../../contexts/operations/adapters/outbound/persistence/resource/firestore/resource-files.server.ts'
import { firestoreRepositories } from '../../repository/firestore/repository-main.server.ts'

import type { Firestore } from 'firebase-admin/firestore'

export function firestoreFiles(db: Firestore) {
  return sourceFirestoreFiles(firestoreRepositories, db)
}
