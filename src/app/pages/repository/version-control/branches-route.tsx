import { useRepositoryNavigate } from '../../../layouts/repository/repository-navigation-entry'
import { createFileRoute } from '@tanstack/react-router'
import { VersionsPage } from './versions-page'
import { renderVersionRepository, versionNavigation, versionSearch } from './version-navigation'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/content/branches',
)({
  validateSearch: versionSearch,
  component: RoutePage,
})

function RoutePage() {
  const params = Route.useParams()
  const { branch } = Route.useSearch()
  const navigate = useRepositoryNavigate(Route.useNavigate())
  return (
    <VersionsPage
      section="branches"
      selectedBranch={branch}
      onBranchChange={(nextBranch) =>
        void navigate({ search: (previous) => ({ ...previous, branch: nextBranch }) })
      }
      renderRepository={renderVersionRepository}
      renderNavigation={versionNavigation(params)}
    />
  )
}
