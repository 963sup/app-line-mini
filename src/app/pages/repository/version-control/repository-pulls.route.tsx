import { RepositoryItemShare } from '../repository-item-navigation.view'
import { useRepositoryNavigate } from '../../../layouts/repository/repository-navigation-entry.view'
import { createFileRoute } from '@tanstack/react-router'
import { VersionsPage } from './repository-versions.page'
import {
  renderVersionRepository,
  versionNavigation,
  versionSearch,
} from './repository-version-navigation.view'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/pulls')({
  validateSearch: (search: Record<string, unknown>): { branch?: string; pull?: number } => ({
    ...versionSearch(search),
    pull:
      typeof search.pull === 'number' && Number.isSafeInteger(search.pull) && search.pull > 0
        ? search.pull
        : undefined,
  }),
  component: RoutePage,
})

function RoutePage() {
  const params = Route.useParams()
  const { branch, pull } = Route.useSearch()
  const navigate = useRepositoryNavigate(Route.useNavigate())
  return (
    <>
      {pull !== undefined && <RepositoryItemShare section="pulls" number={pull} />}
      <VersionsPage
        section="pulls"
        selectedBranch={branch}
        selectedPull={pull}
        onBranchChange={(nextBranch) =>
          void navigate({ search: (previous) => ({ ...previous, branch: nextBranch }) })
        }
        renderRepository={renderVersionRepository}
        renderNavigation={versionNavigation(params)}
      />
    </>
  )
}
