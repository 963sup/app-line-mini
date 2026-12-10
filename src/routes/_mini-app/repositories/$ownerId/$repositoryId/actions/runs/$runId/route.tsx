import { createFileRoute, Link } from '@tanstack/react-router'
import { ActionRunDetailPage } from '../../../../../../../../app/pages/repository/action-run-page'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/actions/runs/$runId',
)({
  component: RoutePage,
})

function RoutePage() {
  const { ownerId, repositoryId, runId } = Route.useParams()
  const search = Route.useSearch()
  return (
    <ActionRunDetailPage
      runId={runId}
      backLink={
        <Link
          to="/repositories/$ownerId/$repositoryId/actions"
          params={{ ownerId, repositoryId }}
          search={search}
        >
          返回 Actions
        </Link>
      }
    />
  )
}
