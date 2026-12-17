import type { Firestore } from 'firebase-admin/firestore'
import { firestoreIssues as sourceFirestoreIssues } from '../../../../infrastructure/persistence/repository/firestore/issue.server.ts'
import { firestoreRepositories } from './repository.server.ts'
import { accountUserExists } from '../../../operations/account/collaboration.server.ts'
import { contentFileReferences } from '../../../../infrastructure/persistence/resource/firestore/file-references.server.ts'
import { readableMentions } from './readable-mentions.server.ts'
import { collaborationRoutes } from '../../../../contexts/repository/contracts/index.ts'
import { firestoreEventPublisher } from '../../../../infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { firestoreClassifications } from './classifications.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const firestoreIssues: (db: Firestore) => ReturnType<typeof sourceFirestoreIssues> =
  sourceFirestoreIssues.bind(
    undefined,
    firestoreRepositories,
    accountUserExists,
    (db: Firestore) => contentFileReferences(db).revision,
    readableMentions,
    firestoreClassifications,
    firestoreEventPublisher(collaborationRoutes),
  )
