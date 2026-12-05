import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryDiscussions } from '../../../../../contexts/repository/ui'
import { useRepositoryPage } from './-repository-context'
export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/discussions/')({
  component: Page,
})
function Page() {
  const { subject, ownerId, repositoryId, canManage, archived } = useRepositoryPage()
  return (
    <RepositoryDiscussions
      scope={{ subject, repositoryId }}
      canManage={canManage}
      archived={archived}
      renderThread={(number, title) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/discussions/$discussionNumber"
          params={{ ownerId, repositoryId, discussionNumber: String(number) }}
        >
          #{number} {title}
        </Link>
      )}
    />
  )
}
