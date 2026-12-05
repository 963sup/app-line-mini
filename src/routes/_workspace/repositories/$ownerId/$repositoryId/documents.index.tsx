import { createFileRoute, Link } from '@tanstack/react-router'
import { RepositoryDocuments } from '../../../../../contexts/repository/ui'
import { useRepositoryPage } from './-repository-context'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/documents/')({
  component: Page,
})

function Page() {
  const { subject, ownerId, repositoryId, canManage, archived } = useRepositoryPage()
  return (
    <RepositoryDocuments
      scope={{ subject, repositoryId }}
      canWrite={canManage && !archived}
      renderDocument={(documentId, title) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/documents/$documentId"
          params={{ ownerId, repositoryId, documentId }}
        >
          {title}
        </Link>
      )}
    />
  )
}
