import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { insightSectionTitle } from '../../-insight-sections'
import { RepositoryInsightsPage } from '../../../../../../../app/pages/repository/insights-page'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/insights/$section',
)({
  loader: ({ params: { section, ownerId } }) => {
    const title = insightSectionTitle(section, ownerId)
    if (!title) throw notFound()
    return title
  },
  component: RoutePage,
})

function RoutePage() {
  return (
    <RepositoryInsightsPage
      title={Route.useLoaderData()}
      section={Route.useParams().section}
      renderRepository={(ownerId, repositoryId, label) => (
        <Link
          className="underline"
          to="/repositories/$ownerId/$repositoryId/content/versions"
          params={{ ownerId, repositoryId }}
        >
          {label}
        </Link>
      )}
      renderPerson={(accountId, name) => (
        <Link
          className="font-medium text-primary hover:underline"
          to="/profile/$accountId"
          params={{ accountId }}
        >
          {name}
        </Link>
      )}
    />
  )
}
