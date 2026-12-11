import {
  findWorkflow,
  repositoryWorkflows,
  type WorkflowId,
} from '../../../../../../contexts/repository/contracts/client'
import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { ActionsLayout } from '../../../../../../app/layouts/repository/actions-layout'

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
    <ActionsLayout
      navigation={
        repositoryWorkflows.length > 0 && (
          <nav aria-label="Workflows" className="page-subnav">
            {[{ id: undefined, name: 'All workflows' }, ...repositoryWorkflows].map((item) => (
              <Link
                key={item.id ?? 'all'}
                to="/repositories/$ownerId/$repositoryId/actions"
                params={params}
                search={{ workflow: item.id }}
                activeOptions={{ exact: true, includeSearch: true, explicitUndefined: true }}
                aria-current={workflow === item.id ? 'page' : undefined}
              >
                {item.name}
              </Link>
            ))}
          </nav>
        )
      }
    >
      <Outlet />
    </ActionsLayout>
  )
}
