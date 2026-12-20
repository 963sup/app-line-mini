import { RepositoryLink } from '../../layouts/mini-app/mini-app-resource-navigation.view'
import { createFileRoute } from '@tanstack/react-router'
import { OwnerRepositoriesPage } from './repository-owner-repositories.page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/')({
  validateSearch: (raw): { create?: true } => ({ create: raw.create === true ? true : undefined }),
  component: RoutePage,
})

function RoutePage() {
  const { ownerId } = Route.useParams()
  const { create } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <OwnerRepositoriesPage
      renderLink={(repo) => (
        <RepositoryLink params={{ ownerId, repositoryId: repo.id }}>{repo.name}</RepositoryLink>
      )}
      ownerId={ownerId}
      create={create}
      dismissCreate={() => {
        if (create)
          void navigate({
            search: (previous) => ({ ...previous, create: undefined }),
            replace: true,
          })
      }}
      openRepository={(repositoryId) =>
        navigate({
          to: '/repositories/$ownerId/$repositoryId',
          params: { ownerId, repositoryId },
        })
      }
    />
  )
}
