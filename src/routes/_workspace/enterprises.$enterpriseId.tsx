import { createFileRoute } from '@tanstack/react-router'
import { WorkspaceAccountPage } from './-workspace-account-page'

export const Route = createFileRoute('/_workspace/enterprises/$enterpriseId')({
  component: Page,
})

function Page() {
  const { enterpriseId } = Route.useParams()
  return <WorkspaceAccountPage id={enterpriseId} kind="Enterprise" />
}
