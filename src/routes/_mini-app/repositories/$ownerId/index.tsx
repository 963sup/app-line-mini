import { createFileRoute, Link } from '@tanstack/react-router'
import { OwnerRepositoriesPage } from '../../../../app/pages/repository/owner-repositories-page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/')({
  component: RoutePage,
})

function RoutePage() {
  const { ownerId } = Route.useParams()
  return (
    <OwnerRepositoriesPage
      renderLink={(repo) => (
        <Link to="/repositories/$ownerId/$repositoryId" params={{ ownerId, repositoryId: repo.id }}>
          {repo.name}
        </Link>
      )}
      ownerId={Route.useParams().ownerId}
    />
  )
}
