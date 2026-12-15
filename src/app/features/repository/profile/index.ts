import { lazy } from 'react'

export { PopularRepositories } from '../repository/popular-repositories'

/** Contribution history is activated by the overview, independently of the other tabs. */
export const ProfileContributions = lazy(async () => ({
  default: (await import('../contribution/profile-contributions')).ProfileContributions,
}))

/** Full repository and star lists are loaded by their selected profile tab. */
export const RepositoryRows = lazy(async () => ({
  default: (await import('../repository/repository-rows')).RepositoryRows,
}))
export const ProfileStars = lazy(async () => ({
  default: (await import('../star/repository-stars')).ProfileStars,
}))
