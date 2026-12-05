import { createFileRoute } from '@tanstack/react-router'
import { RepositoryActions } from '../../../../../contexts/repository/ui'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/actions/')({
  component: () => <RepositoryActions {...Route.useParams()} {...Route.useSearch()} />,
})
