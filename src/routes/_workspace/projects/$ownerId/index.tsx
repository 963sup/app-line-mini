import { createFileRoute } from '@tanstack/react-router'
import { OwnerProjects } from '../../../../contexts/project/ui'
import { useWorkspace } from '../../-workspace-context'

export const Route = createFileRoute('/_workspace/projects/$ownerId/')({ component: Page })
function Page() {
  const workspace = useWorkspace()
  const { ownerId } = Route.useParams()
  return workspace ? <OwnerProjects key={ownerId} ownerId={ownerId} subject={workspace.account.id} /> : null
}
