import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryWiki } from '../../../../../contexts/repository/ui'
import { useRepositoryPage } from './-repository-context'
export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/wiki/')({
  component: Page,
})
function Page() {
  const { subject, ownerId, repositoryId, canManage, archived } = useRepositoryPage()
  return (
    <RepositoryWiki
      scope={{ subject, repositoryId }}
      canWrite={canManage && !archived}
      renderPage={(slug, label, version) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/wiki/$slug"
          params={{ ownerId, repositoryId, slug }}
          search={{ version }}
        >
          {label}
        </Link>
      )}
    />
  )
}
