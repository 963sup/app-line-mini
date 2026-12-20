import {
  readDiscussionAnnouncement,
  firestoreDiscussions as sourceFirestoreDiscussions,
} from '../../../../infrastructure/persistence/repository/firestore/discussions.server.ts'
import { firestoreRepositories } from './repository.server.ts'
import { readableMentions } from './readable-mentions.server.ts'
import { collaborationRoutes } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'
import { firestoreEventPublisher } from '../../../../infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts'
import { firestoreIssues } from './issue.server.ts'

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
