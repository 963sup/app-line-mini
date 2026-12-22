import { createFileRoute } from '@tanstack/react-router'
import { RepositoryLabels } from '../../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

function RepositoryLabelsPage() {
  const { subject, repositoryId, canWrite } = useRepositoryPageContext()
  return <RepositoryLabels scope={{ subject, repositoryId }} canWrite={canWrite} />
}

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/labels')({
  component: RepositoryLabelsPage,
})
