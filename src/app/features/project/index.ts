import { lazy } from 'react'

export { AddIssueToProject } from './project-item/add-issue-to-project'
export { useProjectList } from './project/project-queries'
export type { ProjectListEntry as Project } from '../../../contexts/collaboration/contracts/project-client.api.ts'
export { ProjectItems } from './project-item/project-items'
export { ProjectSettings } from './project/project-settings'
export {
  RepositoryProjectLinks,
  RepositoryProjectViews,
} from './repository-link/repository-project-links'
export { CreateDraftIssue } from './project-item/create-draft-issue'
export { ConvertDraftIssue } from './project-item/convert-draft-issue'

export const ViewForm = lazy(async () => ({
  default: (await import('./views/project-view-form')).ViewForm,
}))
export { ItemArchiveButton } from './project-item/item-archive-button'
export { OwnerProjects } from './project/owner-projects'
export { useProjectRepositoryLink } from './repository-link/change-project-repository-link'
export { CreateProjectForm } from './project/create-project-form'
export { RemoveProjectIssue } from './project-item/remove-project-issue'

export { ProjectSavedView } from './views/project-saved-view'
