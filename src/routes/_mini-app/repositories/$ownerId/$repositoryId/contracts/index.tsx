import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryContractsPage } from '../../../../../../app/pages/repository/contracts-page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/contracts/')({
  component: RoutePage,
})

function RoutePage() {
  const { ownerId, repositoryId } = Route.useParams()
  return (
    <RepositoryContractsPage
      renderContract={(contractId, title) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/contracts/$contractId"
          params={{ ownerId, repositoryId, contractId }}
        >
          {title}
        </Link>
      )}
    />
  )
}
