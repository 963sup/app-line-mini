import { lazy } from 'react'

export { PopularRepositories } from '../repository/repository-popular-repositories.view'

/** Contribution history is activated by the overview, independently of the other tabs. */
export const ProfileContributions = lazy(async () => ({
  default: (await import('../contribution/repository-profile-contributions.view'))
    .ProfileContributions,
}))

/** Full repository and star lists are loaded by their selected profile tab. */
export const RepositoryRows = lazy(async () => ({
  default: (await import('../repository/repository-rows.view')).RepositoryRows,
}))
export const ProfileStars = lazy(async () => ({
  default: (await import('../star/repository-stars.view')).ProfileStars,
}))
