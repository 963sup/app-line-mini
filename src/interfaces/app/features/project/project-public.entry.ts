import { lazy } from 'react'

export { AddIssueToProject } from './project-item/project-add-issue-to-project.view'
export { useProjectList } from './project/project-queries.model'
export type { ProjectListEntry as Project } from '../../../../contexts/collaboration/contracts/project-client.api.ts'
export { ProjectItems } from './project-item/project-items.view'
export { ProjectSettings } from './project/project-settings.view'
export {
  RepositoryProjectLinks,
  RepositoryProjectViews,
} from './repository-link/project-repository-project-links.view'
export { CreateDraftIssue } from './project-item/project-create-draft-issue.view'
export { ConvertDraftIssue } from './project-item/project-convert-draft-issue.view'

export const ViewForm = lazy(async () => ({
  default: (await import('./views/project-view-form.view')).ViewForm,
}))
export { ItemArchiveButton } from './project-item/project-item-archive-button.view'
export { OwnerProjects } from './project/project-owner-projects.view'
export { useProjectRepositoryLink } from './repository-link/project-change-project-repository-link.model'
export { CreateProjectForm } from './project/project-create-project-form.view'
export { RemoveProjectIssue } from './project-item/project-remove-project-issue.view'

export { ProjectSavedView } from './views/project-saved-view.view'
