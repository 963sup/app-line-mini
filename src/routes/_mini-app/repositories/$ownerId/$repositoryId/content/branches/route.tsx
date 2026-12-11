import { createFileRoute } from '@tanstack/react-router'
import { VersionsPage } from '../../../../../../../app/pages/repository/versions-page'
import {
  renderVersionRepository,
  versionNavigation,
  versionSearch,
} from '../../-version-navigation'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/content/branches',
)({
  validateSearch: versionSearch,
  component: RoutePage,
})

function RoutePage() {
  const params = Route.useParams()
  const { branch } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <VersionsPage
      section="branches"
      selectedBranch={branch}
      onBranchChange={(branch) =>
        void navigate({ search: (previous) => ({ ...previous, branch }) })
      }
      renderRepository={renderVersionRepository}
      renderNavigation={versionNavigation(params)}
    />
  )
}
