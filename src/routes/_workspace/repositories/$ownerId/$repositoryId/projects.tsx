import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryProjectLinks } from '../../../../../contexts/project/ui'
import { useRepositoryPage } from './-repository-context'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/projects')({
  component: Page,
})
function Page() {
  const { ownerId, subject, repositoryId, canManage, archived } = useRepositoryPage()
  return (
    <RepositoryProjectLinks
      key={repositoryId}
      ownerId={ownerId}
      subject={subject}
      repositoryId={repositoryId}
      canEdit={canManage && !archived}
      renderLink={(number, title) => (
        <Link
          to="/projects/$ownerId/$projectNumber"
          params={{ ownerId, projectNumber: String(number) }}
        >
          {title}
        </Link>
      )}
    />
  )
}
