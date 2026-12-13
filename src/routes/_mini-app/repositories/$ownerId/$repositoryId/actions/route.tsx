import * as msg from '@/app/i18n/generated/messages.js'
import {
  findWorkflow,
  repositoryWorkflows,
  type WorkflowId,
} from '../../../../../../contexts/repository/contracts/client'
import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { RepositorySectionLayout } from '../../../../../../app/layouts/repository/section-layout'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/actions')({
  validateSearch: (search: Record<string, unknown>): { workflow?: WorkflowId } => ({
    workflow: findWorkflow(search.workflow)?.id,
  }),
  component: RoutePage,
})

function RoutePage() {
  const params = Route.useParams()
  const { workflow } = Route.useSearch()
  return (
    <RepositorySectionLayout
      navigation={
        repositoryWorkflows.length > 0 && (
          <nav aria-label={msg.workflows_nav()} className="page-subnav">
            {[{ id: undefined, name: 'All workflows' }, ...repositoryWorkflows].map((item) => (
              <Link
                key={item.id ?? 'all'}
                to="/repositories/$ownerId/$repositoryId/actions"
                params={params}
                search={{ workflow: item.id }}
                activeOptions={{ exact: true, includeSearch: true, explicitUndefined: true }}
                aria-current={workflow === item.id ? 'page' : undefined}
              >
                {item.id === undefined
                  ? msg.all_workflows_nav()
                  : item.name === 'Snapshot inventory'
                    ? msg.snapshot_inventory_nav()
                    : item.name}
              </Link>
            ))}
          </nav>
        )
      }
    >
      <Outlet />
    </RepositorySectionLayout>
  )
}
