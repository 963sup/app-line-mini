import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryActions } from '../../../../../contexts/repository/ui'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/actions/runs/$runId')({
  component: Page,
})

function Page() {
  const { ownerId, repositoryId } = Route.useParams()
  return <>
    <Link to="/repositories/$ownerId/$repositoryId/actions" params={{ ownerId, repositoryId }} search={Route.useSearch()}>返回 Actions</Link>
    <RepositoryActions {...Route.useParams()} />
  </>
}
