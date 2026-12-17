import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { RepositoryEvent } from '../../../contexts/repository/contracts/index.ts'
import { receiveCollaboration } from '../../../contexts/repository/contracts/application.ts'
import type { CollaborationFact } from '../../../contexts/repository/contracts/application.ts'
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
  const fact: CollaborationFact | undefined =
    'resourceKind' in event
      ? event
      : event.type === 'issue.closed' && event.collaborationRevision !== undefined
        ? {
            ...event,
            resourceKind: 'issue',
            resourceId: event.issueId,
            collaborationRevision: event.collaborationRevision,
            mentionedUserIds: [],
            participantIds: event.participantIds ?? [],
          }
        : event.type === 'issue.edited' && event.collaborationRevision !== undefined
          ? {
              ...event,
              resourceKind: 'issue',
              resourceId: event.issueId,
              collaborationRevision: event.collaborationRevision,
              mentionedUserIds: [],
              participantIds: [],
              excludedRecipientIds: event.newMentionedUserIds,
            }
          : event.type === 'issue.assigned' &&
              event.collaborationRevision !== undefined &&
              event.actorId
            ? {
                ...event,
                actorId: event.actorId,
                resourceKind: 'issue',
                resourceId: event.issueId,
                collaborationRevision: event.collaborationRevision,
                mentionedUserIds: [],
                participantIds: [],
                excludedRecipientIds: [event.recipientId],
              }
            : undefined
  if (!fact) return Promise.resolve(undefined)
  return receiveCollaboration(
    scope,
    fact,
    {
      canRead: async (unit, source, recipientId) => {
        if (!(await accountUserExists(unit, recipientId))) return false
        return !!(await readVisibleCollaborationSource(
          unit,
          source.resourceKind,
          source.repositoryId,
          source.resourceId,
          recipientId,
        ))
      },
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
