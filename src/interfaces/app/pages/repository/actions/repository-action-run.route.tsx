import { RepositoryNavLink } from '../../../layouts/repository/repository-navigation-entry.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { createFileRoute } from '@tanstack/react-router'
import { ActionRunDetailPage } from './repository-action-run.page'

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
        <RepositoryNavLink
          to="/repositories/$ownerId/$repositoryId/actions"
          params={{ ownerId, repositoryId }}
          search={search}
        >
          {m.back_actions()}
        </RepositoryNavLink>
      }
    />
  )
}
