import { createFileRoute } from '@tanstack/react-router'
import { RepositoryLabels } from '../../../../../contexts/repository/ui'
import { useRepositoryPage } from './-repository-context'
export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/labels')({
  component: Page,
})
function Page() {
  const { subject, repositoryId, canManage, archived } = useRepositoryPage()
  return <RepositoryLabels scope={{ subject, repositoryId }} canWrite={canManage && !archived} />
}
