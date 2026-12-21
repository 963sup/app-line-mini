import { RepositoryNavLink } from '../../../layouts/repository/repository-navigation-entry.view'
import { createFileRoute } from '@tanstack/react-router'
import { RepositoryWikiPage } from './repository-wiki.page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/wiki/')({
  component: RoutePage,
})

function RoutePage() {
  const { ownerId, repositoryId } = Route.useParams()
  return (
    <RepositoryWikiPage
      renderPage={(slug, label, version) => (
        <RepositoryNavLink
          to="/repositories/$ownerId/$repositoryId/wiki/$slug"
          params={{ ownerId, repositoryId, slug }}
          search={{ version }}
        >
          {label}
        </RepositoryNavLink>
      )}
    />
  )
}
