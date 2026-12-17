import { firestoreFiles as sourceFirestoreFiles } from '../../../../infrastructure/persistence/resource/firestore/files.server.ts'
import { firestoreRepositories } from '../../repository/firestore/repository.server.ts'

import type { Firestore } from 'firebase-admin/firestore'
import { listInformation } from '../../../../contexts/resource/contracts/application.ts'

/** Preserve Content.File's published summary shape and its separate history path. */
export function firestoreFiles(db: Firestore) {
  const files = sourceFirestoreFiles(firestoreRepositories, db)
  return {
    ...files,
    reader(repositoryId: string, subject: string) {
      const reader = files.reader(repositoryId, subject)
      return {
        ...reader,
        list: () => listInformation(reader),
      }
    },
  }
}
