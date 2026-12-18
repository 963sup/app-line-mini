import { firestoreFiles as sourceFirestoreFiles } from '../../../../infrastructure/persistence/resource/firestore/files.server.ts'
import { firestoreRepositories } from '../../repository/firestore/repository.server.ts'

import type { Firestore } from 'firebase-admin/firestore'

export function firestoreFiles(db: Firestore) {
  return sourceFirestoreFiles(firestoreRepositories, db)
}
