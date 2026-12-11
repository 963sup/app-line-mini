import { lazy } from 'react'

export const RepositoryIssues = lazy(async () => ({
  default: (await import('./issue/repository-issues')).RepositoryIssues,
}))
export {
  RepositorySettings,
  RepositoryAddressSettings,
  NamedAccess,
} from './repository/settings-panel'
export { useRepositoryList } from './repository/repository-directory'

export { RepositoryActions } from './actions/repository-actions'
export { RepositoryStar, ProfileStars } from './star/repository-stars'
export const RepositoryDiscussions = lazy(async () => ({
  default: (await import('./discussion/repository-discussions')).RepositoryDiscussions,
}))
export const RepositoryMilestones = lazy(async () => ({
  default: (await import('./milestone/repository-milestones')).RepositoryMilestones,
}))
export const RepositoryLabels = lazy(async () => ({
  default: (await import('./label/repository-labels')).RepositoryLabels,
}))
export const RepositoryWiki = lazy(async () => ({
  default: (await import('./wiki/repository-wiki')).RepositoryWiki,
}))
export { ProfileRepositories } from './repository/profile-repositories'
export { IssueTemplateLibrary } from './issue/issue-templates'
export { IssueTemplatePicker } from './issue/issue-template-picker'
export { writeIssue } from './issue/issue-queries'
export { RepositoryPulse } from './pulse/repository-pulse'
export { RepositoryPeople } from './access/repository-people'
export { RepositoryAccessSettings } from './access/repository-access'
export { RepositoryAttendanceButtons } from './activity/repository-attendance-buttons'
export { RepositoryActivity } from './activity/repository-activity'
export { repositoryKeys } from './query-keys'
export { ActionsUsage } from './actions/actions-usage'

export { PopularRepositories } from './repository/popular-repositories'
export const ProfileContributions = lazy(async () => ({
  default: (await import('./contribution/profile-contributions')).ProfileContributions,
}))

export { RepositoryRows } from './repository/repository-rows'
export const RepositoryContributors = lazy(async () => ({
  default: (await import('./contribution/repository-contributors')).RepositoryContributors,
}))

export type { StarFilters } from './star/repository-stars'
export {
  WritableRepositoryPicker,
  useWritableRepositories,
} from './repository/writable-repository-picker'

export { RepositoryCreateForm } from './repository/repository-create-form'

export const RepositoryVersions = lazy(async () => ({
  default: (await import('./version-control/repository-versions')).RepositoryVersions,
}))

export const RepositoryVersionInsights = lazy(async () => ({
  default: (await import('./version-control/version-insights')).RepositoryVersionInsights,
}))

export const SourceInsights = lazy(async () => ({
  default: (await import('./insights/source-insights')).SourceInsights,
}))
export const CommunityStandards = lazy(async () => ({
  default: (await import('./insights/community-standards')).CommunityStandards,
}))
export const RepositoryVisit = lazy(async () => ({
  default: (await import('./traffic/repository-visit')).RepositoryVisit,
}))
