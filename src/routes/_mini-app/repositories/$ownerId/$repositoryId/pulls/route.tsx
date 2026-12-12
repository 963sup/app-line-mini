import { createFileRoute } from '@tanstack/react-router'
import { VersionsPage } from '../../../../../../app/pages/repository/versions-page'
import { renderVersionRepository, versionNavigation, versionSearch } from '../-version-navigation'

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
  const navigate = Route.useNavigate()
  return (
    <VersionsPage
      section="pulls"
      selectedBranch={branch}
      selectedPull={pull}
      onBranchChange={(branch) =>
        void navigate({ search: (previous) => ({ ...previous, branch }) })
      }
      renderRepository={renderVersionRepository}
      renderNavigation={versionNavigation(params)}
    />
  )
}
