import { createFileRoute } from '@tanstack/react-router'
import { WorkspaceAccountPage } from './-workspace-account-page'

export const Route = createFileRoute('/_workspace/organizations/$organizationId')({
  component: Page,
})

function Page() {
  const { organizationId } = Route.useParams()
  return <WorkspaceAccountPage id={organizationId} kind="Organization" />
}
