import { lazy } from 'react'

export { useRepository } from './use-repository'
export { RepositoryProvider, RepositoryRefresh } from './repository-provider'

export const IssueSources = lazy(async () => ({
  default: (await import('./version-control/issue-sources')).IssueSources,
}))
export const RepositoryIssues = lazy(async () => ({
  default: (await import('./issue/repository-issues')).RepositoryIssues,
}))
export {
  RepositoryAdvancedSettings,
  RepositoryVisibility,
  RepositoryGeneral,
  RepositoryAddressSettings,
  NamedAccess,
} from './repository/settings-panel'
export { useRepositoryList } from './repository/repository-directory'

export { RepositoryActions } from './actions/repository-actions'
export { RepositoryStar } from './star/repository-stars'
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
export { IssueTemplateLibrary } from './issue-template/issue-templates'

export { RepositoryPulse } from './pulse/repository-pulse'
export { RepositoryPeople } from './access/repository-people'
export { RepositoryAccessSettings } from './access/repository-access'
export { RepositoryCheckInButtons } from './actions/repository-check-in-buttons'
export { RepositoryActivity } from './actions/repository-activity'

export { ActionsUsage } from './actions/actions-usage'

export { RepositoryRows } from './repository/repository-rows'
export const RepositoryContributors = lazy(async () => ({
  default: (await import('./contribution/repository-contributors')).RepositoryContributors,
}))

export { RepositoryCreateForm } from './repository/repository-create-form'

export const RepositoryVersionBar = lazy(async () => ({
  default: (await import('./version-control/version-bar')).RepositoryVersionBar,
}))
export const RepositoryVersions = lazy(async () => ({
  default: (await import('./version-control/repository-versions')).RepositoryVersions,
}))

export const RepositoryVersionInsights = lazy(async () => ({
  default: (await import('./version-control/version-insights')).RepositoryVersionInsights,
}))

export const SourceInsights = lazy(async () => ({
  default: (await import('./insights/source-insights')).SourceInsights,
}))
export const SecurityPolicy = lazy(async () => ({
  default: (await import('./security/security-policy')).SecurityPolicy,
}))
export const CommunityStandards = lazy(async () => ({
  default: (await import('./insights/community-standards')).CommunityStandards,
}))
export const RepositoryVisit = lazy(async () => ({
  default: (await import('./traffic/repository-visit')).RepositoryVisit,
}))
export const OrganizationMap = lazy(async () => ({
  default: (await import('./location/organization-map')).OrganizationMap,
}))
export const RepositoryLocation = lazy(async () => ({
  default: (await import('./location/repository-location')).RepositoryLocation,
}))
