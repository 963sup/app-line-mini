import { Link, createFileRoute } from '@tanstack/react-router'
import { RepositoryProjectsPage } from './repository-projects.page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/projects')({
  component: RoutePage,
})

function RoutePage() {
  const { ownerId } = Route.useParams()
  return (
    <RepositoryProjectsPage
      renderLink={(number, title) => (
        <Link
          to="/projects/$ownerId/$projectNumber"
          params={{ ownerId, projectNumber: String(number) }}
        >
          {title}
        </Link>
      )}
    />
  )
}
