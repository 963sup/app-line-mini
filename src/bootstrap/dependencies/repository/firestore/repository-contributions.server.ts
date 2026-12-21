import {
  readContributionIssues,
  readContributions,
  readRepositoryContributors,
} from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-contributions.server.ts'
import { readActiveWatchSubjects } from '../../../../contexts/communication/adapters/outbound/persistence/notification/firestore/notification-subscription.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
const readContributionsWithSource = readContributions.bind(undefined, firestoreRepositories)
const readContributionIssuesWithSource = readContributionIssues.bind(
  undefined,
  firestoreRepositories,
)
const readRepositoryContributorsWithSource = readRepositoryContributors.bind(
  undefined,
  firestoreRepositories,
  readActiveWatchSubjects,
)
export {
  readContributionsWithSource as readContributions,
  readContributionIssuesWithSource as readContributionIssues,
  readRepositoryContributorsWithSource as readRepositoryContributors,
}
