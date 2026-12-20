import { lazy } from 'react'

/** The full project list is needed only when its view is selected. */
export const OwnerProjects = lazy(async () => ({
  default: (await import('../project/project-owner-projects.view')).OwnerProjects,
}))
