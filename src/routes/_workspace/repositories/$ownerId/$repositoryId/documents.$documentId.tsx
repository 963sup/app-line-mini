import { createFileRoute, Link, notFound, useLocation } from '@tanstack/react-router'
import { RepositoryDocuments } from '../../../../../contexts/repository/ui'
import { useRepositoryPage } from './-repository-context'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/documents/$documentId')({
  beforeLoad: ({ params }) => {
    if (!/^[a-f0-9]{64}$/.test(params.documentId)) throw notFound()
  },
  component: Page,
})

function Page() {
  const { subject, ownerId, repositoryId, archived, canManage } = useRepositoryPage()
  const { documentId } = Route.useParams()
  const revisionId = useLocation({ select: (location) => location.hash })
  return (
    <>
      <Link to="/repositories/$ownerId/$repositoryId/documents" params={{ ownerId, repositoryId }}>
        返回文件清單
      </Link>
      <RepositoryDocuments
        scope={{ subject, repositoryId }}
        documentId={documentId}
        revisionId={revisionId}
        canWrite={canManage && !archived}
      />
    </>
  )
}
