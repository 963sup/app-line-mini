import { firestoreInbox as sourceInbox } from '../../../../infrastructure/persistence/notification/firestore/inbox.server.ts'
import {
  readRepositorySummary,
  readVisibleIssueSources,
  readVisibleCollaborationSource,
} from '../../../operations/repository/collaboration.server.ts'
/** Bind authorized Repository readers to Notification persistence. */
export const firestoreInbox = sourceInbox.bind(
  undefined,
  readRepositorySummary,
  readVisibleIssueSources,
  readVisibleCollaborationSource,
)
