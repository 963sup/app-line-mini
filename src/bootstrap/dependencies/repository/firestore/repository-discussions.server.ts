import {
  readDiscussionAnnouncement,
  firestoreDiscussions as sourceFirestoreDiscussions,
} from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-discussions.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'
import { readableMentions } from './repository-readable-mentions.server.ts'
import { collaborationRoutes } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'
import { firestoreEventPublisher } from '../../../../infrastructure/messaging/event-bus/repository/event-bus-repository-event-bus.server.ts'
import { firestoreIssues } from './repository-issue.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const firestoreDiscussions = sourceFirestoreDiscussions.bind(
  undefined,
  firestoreRepositories,
  readableMentions,
  firestoreIssues,
  firestoreEventPublisher(collaborationRoutes),
)

/** Repository owns the source revision and current disclosure eligibility. */
export const readPublishedDiscussionAnnouncement = readDiscussionAnnouncement.bind(
  undefined,
  firestoreRepositories,
)
