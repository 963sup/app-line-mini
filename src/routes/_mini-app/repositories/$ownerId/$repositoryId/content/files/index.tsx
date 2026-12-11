import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryFilesPage } from '../../../../../../../app/pages/repository/files-page'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/content/files/',
)({
  component: RoutePage,
})

function RoutePage() {
  const { ownerId, repositoryId } = Route.useParams()
  return (
    <RepositoryFilesPage
      renderFile={(fileId, title) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/content/files/$fileId"
          params={{ ownerId, repositoryId, fileId }}
        >
          {title}
        </Link>
      )}
    />
  )
}
