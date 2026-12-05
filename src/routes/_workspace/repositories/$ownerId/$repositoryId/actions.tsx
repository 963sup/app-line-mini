import { findWorkflow, type WorkflowId } from '../../../../../contexts/repository/contracts'
import { createFileRoute, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/actions')({
  validateSearch: (search: Record<string, unknown>): { workflow?: WorkflowId } => ({
    workflow: findWorkflow(search.workflow)?.id,
  }),
  component: Outlet,
})
