import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryActionsPage } from '../../../../../../app/pages/repository/actions-page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/actions/')({
  component: RoutePage,
})

function RoutePage() {
  const params = Route.useParams()
  const { workflow } = Route.useSearch()
  return (
    <RepositoryActionsPage
      workflow={workflow}
      renderRun={(runId, label) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/actions/runs/$runId"
          params={{ ...params, runId }}
          search={{ workflow }}
        >
          {label}
        </Link>
      )}
    />
  )
}
