import { lazy } from 'react'

export { RepositoryDirectory } from './repository-directory'

export const SidebarRepositories = lazy(async () => ({
  default: (await import('./sidebar-repositories')).SidebarRepositories,
}))
