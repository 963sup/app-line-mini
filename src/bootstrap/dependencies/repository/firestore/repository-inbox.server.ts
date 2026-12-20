import { firestoreInbox as sourceInbox } from '../../../../contexts/communication/adapters/outbound/persistence/notification/firestore/notification-inbox.server.ts'
import {
  readRepositorySummary,
  readVisibleCollaborationSource,
  readVisibleIssueSources,
} from '../../../operations/repository/repository-collaboration.server.ts'

export const firestoreInbox = sourceInbox.bind(
  undefined,
  readRepositorySummary,
  readVisibleIssueSources,
  readVisibleCollaborationSource,
)
