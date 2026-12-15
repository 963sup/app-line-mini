import { lazy } from 'react'

export const RepositoryWatch = lazy(async () => ({
  default: (await import('./repository-watch')).RepositoryWatch,
}))
