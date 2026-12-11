import { repositorySubscription as sourceSubscription } from '../../../../infrastructure/persistence/notification/firestore/repository-subscription.server.ts'
import {
  readRepositorySummary,
  readRecentClosures,
} from '../../../operations/repository/collaboration.server.ts'
/** Wire the source facts; the subscription adapter owns its own data. */
export const repositorySubscription = sourceSubscription.bind(
  undefined,
  readRepositorySummary,
  readRecentClosures,
)
