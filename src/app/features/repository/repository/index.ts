import { lazy } from 'react'

export const SidebarRepositories = lazy(async () => ({
  default: (await import('./sidebar-repositories')).SidebarRepositories,
}))
