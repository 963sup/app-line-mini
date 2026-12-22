import { Link, createFileRoute } from '@tanstack/react-router'
import { RepositoryProjectLinks } from '../../features/project/project-public.entry'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context.model'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/projects')({
  component: RoutePage,
})

function RoutePage() {
  const { ownerId: linkOwnerId } = Route.useParams()
  const { ownerId, subject, repositoryId, canWrite } = useRepositoryPageContext()
  return (
    <RepositoryProjectLinks
      key={repositoryId}
      ownerId={ownerId}
      subject={subject}
      repositoryId={repositoryId}
      canEdit={canWrite}
      renderLink={(number, title) => (
        <Link
          to="/projects/$ownerId/$projectNumber"
          params={{ ownerId: linkOwnerId, projectNumber: String(number) }}
        >
          {title}
        </Link>
      )}
    />
  )
}
