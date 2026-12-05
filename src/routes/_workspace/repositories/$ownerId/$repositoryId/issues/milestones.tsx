import { createFileRoute } from '@tanstack/react-router'
import { RepositoryMilestones } from '../../../../../../contexts/repository/ui'
import { useRepositoryPage } from '../-repository-context'
export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/issues/milestones')({
  component: Page,
})
function Page() {
  const { subject, repositoryId, canManage, archived } = useRepositoryPage()
  return (
    <RepositoryMilestones scope={{ subject, repositoryId }} canWrite={canManage && !archived} />
  )
}
