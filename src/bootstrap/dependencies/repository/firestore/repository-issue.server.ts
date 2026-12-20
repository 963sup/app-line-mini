import type { Firestore } from 'firebase-admin/firestore'
import { firestoreIssues as sourceFirestoreIssues } from '../../../../infrastructure/persistence/repository/firestore/repository-issue.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'
import { accountUserExists } from '../../../operations/account/account-collaboration.server.ts'
import { readFileRevision } from '../../../../infrastructure/persistence/resource/firestore/resource-file-references.server.ts'
import { readableMentions } from './repository-readable-mentions.server.ts'
import { collaborationRoutes } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'
import { firestoreEventPublisher } from '../../../../infrastructure/messaging/event-bus/repository/event-bus-repository-event-bus.server.ts'
import { firestoreClassifications } from './repository-classifications.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const firestoreIssues: (db: Firestore) => ReturnType<typeof sourceFirestoreIssues> =
  sourceFirestoreIssues.bind(
    undefined,
    firestoreRepositories,
    accountUserExists,
    readFileRevision,
    readableMentions,
    firestoreClassifications,
    firestoreEventPublisher(collaborationRoutes),
  )
