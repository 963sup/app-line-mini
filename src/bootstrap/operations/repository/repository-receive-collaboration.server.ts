import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { RepositoryEvent } from '../../../contexts/collaboration/contracts/repository-public.api.ts'
import { receiveCollaborationEvent } from '../../../contexts/communication/contracts/notification-application.api.ts'
import {
  readNotificationThread,
  saveNotificationThread,
  subscribedCandidatePage,
} from '../../../contexts/communication/adapters/outbound/persistence/notification/firestore/notification-thread.server.ts'
import {
  readWatch,
  watchCandidatePage,
} from '../../../contexts/communication/adapters/outbound/persistence/notification/firestore/notification-subscription.server.ts'
import {
  readCollaborationParticipantPage,
  readVisibleCollaborationSource,
} from './repository-collaboration.server.ts'
import { accountUserExists } from '../account/account-collaboration.server.ts'

export function receiveRepositoryCollaboration(
  scope: TransactionScope,
  event: RepositoryEvent,
  cursor?: string,
) {
  return receiveCollaborationEvent(
    scope,
    event,
    {
      exists: accountUserExists,
      readWatch,
      visible: (unit, source, recipientId) =>
        readVisibleCollaborationSource(
          unit,
          source.resourceKind,
          source.repositoryId,
          source.resourceId,
          recipientId,
        ),
      participants: (unit, source, after) =>
        readCollaborationParticipantPage(
          unit,
          source.resourceKind,
          source.repositoryId,
          source.resourceId,
          source.occurredAt,
          source.collaborationRevision,
          after,
        ),
      subscribed: subscribedCandidatePage,
      watchers: watchCandidatePage,
      read: readNotificationThread,
      save: saveNotificationThread,
    },
    cursor,
  )
}
