import { RepositoryLabels } from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryLabelsPage() {
  const { subject, repositoryId, canManage, archived } = useRepositoryPageContext()
  return <RepositoryLabels scope={{ subject, repositoryId }} canWrite={canManage && !archived} />
}
