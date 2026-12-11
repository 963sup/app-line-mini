import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryViewsPage } from '../../../../../../app/pages/repository/repository-views-page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/views')({
  component: RoutePage,
})

function RoutePage() {
  const { ownerId } = Route.useParams()
  return (
    <RepositoryViewsPage
      renderLink={(number, viewId, name) => (
        <Link
          className="font-medium underline underline-offset-4"
          to="/projects/$ownerId/$projectNumber/views/$viewId"
          params={{ ownerId, projectNumber: String(number), viewId }}
        >
          {name}
        </Link>
      )}
    />
  )
}
