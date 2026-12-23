import { lazy } from 'react'

export { run as readPublicRepository } from '../../../../contexts/collaboration/adapters/inbound/functions/repository/repository/read-public-container.functions'

export { useRepository } from './repository-use-repository.model'
export { RepositoryProvider, RepositoryRefresh } from './repository-provider.view'

export const IssueSources = lazy(async () => ({
  default: (await import('./version-control/repository-issue-sources.view')).IssueSources,
}))
export const RepositoryIssues = lazy(async () => ({
  default: (await import('./issue/repository-issues.view')).RepositoryIssues,
}))
export const RepositoryAdvancedSettings = lazy(async () => ({
  default: (await import('./repository/repository-settings.view')).RepositoryAdvancedSettings,
}))
export const RepositoryGeneral = lazy(async () => ({
  default: (await import('./repository/repository-settings.view')).RepositoryGeneral,
}))
export const RepositoryVisibility = lazy(async () => ({
  default: (await import('./repository/repository-settings.view')).RepositoryVisibility,
}))
export const NamedAccess = lazy(async () => ({
  default: (await import('./access/repository-named-access.view')).NamedAccess,
}))
export const RepositoryAddressSettings = lazy(async () => ({
  default: (await import('./location/repository-address-settings.view')).RepositoryAddressSettings,
}))
export {
  useRepositoryList,
  useOutsideRepositories,
  type RepositoryDirectoryEntry,
} from './repository/repository-directory-query.model'

export { RepositoryActions } from './actions/repository-actions.view'
export { RepositoryStar } from './star/repository-stars.view'
export const RepositoryDiscussions = lazy(async () => ({
  default: (await import('./discussion/repository-discussions.view')).RepositoryDiscussions,
}))
export const RepositoryMilestones = lazy(async () => ({
  default: (await import('./milestone/repository-milestones.view')).RepositoryMilestones,
}))
export const RepositoryLabels = lazy(async () => ({
  default: (await import('./label/repository-labels.view')).RepositoryLabels,
}))
export const RepositoryWiki = lazy(async () => ({
  default: (await import('./wiki/repository-wiki.view')).RepositoryWiki,
}))
export { ProfileRepositories } from './repository/repository-profile-repositories.view'
export { IssueTemplateLibrary } from './issue-template/repository-issue-templates.view'

export { RepositoryPulse } from './pulse/repository-pulse.view'
export { RepositoryPeople } from './access/repository-people.view'
export { RepositoryAccessSettings } from './access/repository-access.view'

export { ActionsUsage } from './actions/repository-actions-usage.view'

export { RepositoryRows } from './repository/repository-rows.view'
export const RepositoryContributors = lazy(async () => ({
  default: (await import('./contribution/repository-contributors.view')).RepositoryContributors,
}))

export { RepositoryCreateForm } from './repository/repository-create-form.view'

export const RepositoryVersionBar = lazy(async () => ({
  default: (await import('./version-control/repository-version-bar.view')).RepositoryVersionBar,
}))
export type { VersionPresentation } from './version-control/repository-versions.view'
export const RepositoryVersions = lazy(async () => ({
  default: (await import('./version-control/repository-versions.view')).RepositoryVersions,
}))

export const RepositoryVersionInsights = lazy(async () => ({
  default: (await import('./version-control/repository-version-insights.view'))
    .RepositoryVersionInsights,
}))

export const SourceInsights = lazy(async () => ({
  default: (await import('./insights/repository-source-insights.view')).SourceInsights,
}))
export const SecurityPolicy = lazy(async () => ({
  default: (await import('./security/repository-security-policy.view')).SecurityPolicy,
}))
export const CommunityStandards = lazy(async () => ({
  default: (await import('./insights/repository-community-standards.view')).CommunityStandards,
}))
export const RepositoryVisit = lazy(async () => ({
  default: (await import('./traffic/repository-visit.view')).RepositoryVisit,
}))
export const OrganizationMap = lazy(async () => ({
  default: (await import('./location/repository-organization-map.view')).OrganizationMap,
}))
export const RepositoryLocation = lazy(async () => ({
  default: (await import('./location/repository-location.view')).RepositoryLocation,
}))
