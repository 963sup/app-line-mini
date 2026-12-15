import { firestoreInbox as sourceInbox } from '../../../../infrastructure/persistence/repository/firestore/inbox.server.ts'
import {
  readRepositorySummary,
  readVisibleIssueSources,
  readVisibleCollaborationSource,
} from '../../../operations/repository/collaboration.server.ts'
export const firestoreInbox = sourceInbox.bind(
  undefined,
  readRepositorySummary,
  readVisibleIssueSources,
  readVisibleCollaborationSource,
)
