import { createFileRoute, Link } from '@tanstack/react-router'
import { VersionsPage } from '../../../../../../../app/pages/repository/versions-page'

/** Version workspace has a shareable repository-local route; mutations remain in the feature. */
export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/content/versions',
)({
  component: RoutePage,
})

function RoutePage() {
  return (
    <VersionsPage
      renderRepository={(ownerId, repositoryId, label) => (
        <Link
          className="underline"
          to="/repositories/$ownerId/$repositoryId/content/versions"
          params={{ ownerId, repositoryId }}
        >
          {label}
        </Link>
      )}
    />
  )
}
