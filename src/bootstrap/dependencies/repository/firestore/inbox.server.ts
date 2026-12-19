import { firestoreInbox as sourceInbox } from '../../../../infrastructure/persistence/notification/firestore/inbox.server.ts'
import {
  readRepositorySummary,
  readVisibleCollaborationSource,
  readVisibleIssueSources,
} from '../../../operations/repository/collaboration.server.ts'

export const firestoreInbox = sourceInbox.bind(
  undefined,
  readRepositorySummary,
  readVisibleIssueSources,
  readVisibleCollaborationSource,
)
