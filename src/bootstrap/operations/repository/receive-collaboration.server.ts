import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { RepositoryEvent } from '../../../contexts/collaboration/repository/contracts/index.ts'
import { receiveCollaborationEvent } from '../../../contexts/collaboration/repository/contracts/application.ts'
import {
  readCollaborationThread,
  saveCollaborationThread,
  subscribedCandidatePage,
} from '../../../infrastructure/persistence/repository/firestore/thread.server.ts'
import { watchCandidatePage } from '../../../infrastructure/persistence/repository/firestore/repository-subscription.server.ts'
import {
  readCollaborationParticipantPage,
  readVisibleCollaborationSource,
} from './collaboration.server.ts'
import { accountUserExists } from '../account/collaboration.server.ts'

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
      read: readCollaborationThread,
      save: saveCollaborationThread,
    },
    cursor,
  )
}
