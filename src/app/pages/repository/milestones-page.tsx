import { RepositoryMilestones } from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryMilestonesPage() {
  const { subject, repositoryId, canManage, archived } = useRepositoryPageContext()
  return (
    <RepositoryMilestones scope={{ subject, repositoryId }} canWrite={canManage && !archived} />
  )
}
