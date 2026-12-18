import { createFileRoute } from '@tanstack/react-router'
import { RepositoryLabels } from '../../../features/repository'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context'

function RepositoryLabelsPage() {
  const { subject, repositoryId, canManage, archived } = useRepositoryPageContext()
  return <RepositoryLabels scope={{ subject, repositoryId }} canWrite={canManage && !archived} />
}

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/labels')({
  component: RepositoryLabelsPage,
})
