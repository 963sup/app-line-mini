import { Link, createFileRoute } from '@tanstack/react-router'
import { RepositoryProjectViews } from '../../features/project/project-public.entry'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context.model'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/views')({
  component: RoutePage,
})

function RoutePage() {
  const { ownerId: linkOwnerId } = Route.useParams()
  const { ownerId, subject, repositoryId } = useRepositoryPageContext()
  return (
    <RepositoryProjectViews
      ownerId={ownerId}
      subject={subject}
      repositoryId={repositoryId}
      renderLink={(number, viewId, name) => (
        <Link
          className="font-medium underline underline-offset-4"
          to="/projects/$ownerId/$projectNumber/views/$viewId"
          params={{ ownerId: linkOwnerId, projectNumber: String(number), viewId }}
        >
          {name}
        </Link>
      )}
    />
  )
}
