import { createFileRoute, Link } from '@tanstack/react-router'
import { WikiIndexPage } from '../../../../../../app/pages/repository/wiki-page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/wiki/')({
  component: RoutePage,
})

function RoutePage() {
  const { ownerId, repositoryId } = Route.useParams()
  return (
    <WikiIndexPage
      renderPage={(slug, label, version) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/wiki/$slug"
          params={{ ownerId, repositoryId, slug }}
          search={{ version }}
        >
          {label}
        </Link>
      )}
    />
  )
}
