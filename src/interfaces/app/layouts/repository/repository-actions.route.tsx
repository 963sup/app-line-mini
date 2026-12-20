import { RepositoryNavLink } from './repository-navigation-entry.view'
import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import {
  findWorkflow,
  repositoryWorkflows,
  snapshotWorkflow,
} from '../../../../contexts/collaboration/contracts/repository-client.api'
import type { WorkflowId } from '../../../../contexts/collaboration/contracts/repository-client.api'
import { Outlet, createFileRoute, useMatchRoute } from '@tanstack/react-router'
import { RepositorySectionLayout } from './repository-section.layout'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/actions')({
  validateSearch: (search: Record<string, unknown>): { workflow?: WorkflowId } => ({
    workflow: findWorkflow(search.workflow)?.id,
  }),
  component: RoutePage,
})

function RoutePage() {
  const params = Route.useParams()
  const { workflow } = Route.useSearch()
  const activity = useMatchRoute()({
    to: '/repositories/$ownerId/$repositoryId/actions/activity',
    params,
    includeSearch: false,
  })
  return (
    <RepositorySectionLayout
      navigation={
        <nav aria-label={msg.repository_actions_nav()} className="page-subnav">
          {[{ id: undefined, name: 'All workflows' }, ...repositoryWorkflows].map((item) => (
            <RepositoryNavLink
              key={item.id ?? 'all'}
              to="/repositories/$ownerId/$repositoryId/actions"
              params={params}
              search={{ workflow: item.id }}
              activeOptions={{ exact: true, includeSearch: true, explicitUndefined: true }}
              aria-current={!activity && workflow === item.id ? 'page' : undefined}
            >
              {item.id === undefined
                ? msg.all_workflows_nav()
                : item.id === snapshotWorkflow
                  ? msg.snapshot_inventory_nav()
                  : item.name}
            </RepositoryNavLink>
          ))}
          <RepositoryNavLink
            to="/repositories/$ownerId/$repositoryId/actions/activity"
            params={params}
            activeOptions={{ exact: true, includeSearch: false }}
          >
            {msg.activity_nav()}
          </RepositoryNavLink>
        </nav>
      }
    >
      <Outlet />
    </RepositorySectionLayout>
  )
}
