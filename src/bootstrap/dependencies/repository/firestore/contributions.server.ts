import {
  readContributions,
  readContributionIssues,
  readRepositoryContributors,
} from '../../../../infrastructure/persistence/repository/firestore/contributions.server.ts'
import { firestoreRepositories } from './repository.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
const readContributionsWithSource = readContributions.bind(undefined, firestoreRepositories)
const readContributionIssuesWithSource = readContributionIssues.bind(
  undefined,
  firestoreRepositories,
)
const readRepositoryContributorsWithSource = readRepositoryContributors.bind(
  undefined,
  firestoreRepositories,
)
export {
  readContributionsWithSource as readContributions,
  readContributionIssuesWithSource as readContributionIssues,
  readRepositoryContributorsWithSource as readRepositoryContributors,
}
