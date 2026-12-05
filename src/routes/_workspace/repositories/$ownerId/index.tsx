import { createFileRoute, Link } from '@tanstack/react-router'
import { ProfileRepositories } from '../../../../contexts/repository/ui'
import { useWorkspace } from '../../-workspace-context'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/')({ component: Page })

function Page() {
  const workspace = useWorkspace()
  const { ownerId } = Route.useParams()
  if (!workspace) return null
  return (
    <section>
      <h1>Repositories</h1>
      <ProfileRepositories
        subject={workspace.account.id}
        ownerId={ownerId}
        renderLink={(repo) => (
          <Link to="/repositories/$ownerId/$repositoryId" params={{ ownerId, repositoryId: repo.id }}>
            {repo.name}
          </Link>
        )}
      />
    </section>
  )
}
