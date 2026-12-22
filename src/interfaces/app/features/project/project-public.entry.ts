import { lazy } from 'react'

export { run as readPublicProject } from '../../../../contexts/collaboration/adapters/inbound/functions/project/project/read-public-container.functions'

export { AddIssueToProject } from './project-item/project-add-issue-to-project.view'
export { useProjectList } from './project/project-queries.model'
export type { ProjectListEntry as Project } from '../../../../contexts/collaboration/contracts/project-client.api.ts'
export { ProjectItems } from './project-item/project-items.view'
export { ProjectSettings } from './project/project-settings.view'
export {
  RepositoryProjectLinks,
  RepositoryProjectViews,
} from './repository-link/project-repository-project-links.view'

export const ViewForm = lazy(async () => ({
  default: (await import('./views/project-view-form.view')).ViewForm,
}))
export { OwnerProjects } from './project/project-owner-projects.view'
export { useProjectRepositoryLink } from './repository-link/project-change-project-repository-link.model'
export { CreateProjectForm } from './project/project-create-project-form.view'

export { ProjectSavedView } from './views/project-saved-view.view'
