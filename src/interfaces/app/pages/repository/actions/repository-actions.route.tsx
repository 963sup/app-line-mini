import { RepositoryNavLink } from '../../../layouts/repository/repository-navigation-entry.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Link as AppLink, createFileRoute } from '@tanstack/react-router'
import { RepositoryActionsPage } from './repository-actions.page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/actions/')({
  component: RoutePage,
})

function RoutePage() {
  const params = Route.useParams()
  const { workflow } = Route.useSearch()
  return (
    <>
      <AppLink to="/quick/appointment" search={params}>
        {m.appointment_title()}
      </AppLink>
      <RepositoryActionsPage
        workflow={workflow}
        renderRun={(runId, label) => (
          <RepositoryNavLink
            to="/repositories/$ownerId/$repositoryId/actions/runs/$runId"
            params={{ ...params, runId }}
            search={{ workflow }}
          >
            {label}
          </RepositoryNavLink>
        )}
      />
    </>
  )
}
