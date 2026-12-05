import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { RepositoryContracts } from '../../../../../contexts/contract/ui'
import { useRepositoryPage } from './-repository-context'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/contracts/$contractId')({
  beforeLoad: ({ params }) => {
    if (!/^[a-f0-9]{64}$/.test(params.contractId)) throw notFound()
  },
  component: Page,
})

function Page() {
  const { subject, ownerId, repositoryId, canManage, archived } = useRepositoryPage()
  const { contractId } = Route.useParams()
  return (
    <>
      <Link to="/repositories/$ownerId/$repositoryId/contracts" params={{ ownerId, repositoryId }}>
        返回合約清單
      </Link>
      <RepositoryContracts
        scope={{ subject, repositoryId }}
        contractId={contractId}
        canEdit={canManage && !archived}
        renderIssue={(number, title) => (
          <Link
            to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
            params={{ ownerId, repositoryId, issueNumber: String(number) }}
          >
            #{number} {title}
          </Link>
        )}
        renderEvidence={({ documentId, revisionId }) => (
          <Link
            to="/repositories/$ownerId/$repositoryId/documents/$documentId"
            params={{ ownerId, repositoryId, documentId }}
            hash={revisionId}
          >
            查看文件版本 {revisionId.slice(0, 8)}
          </Link>
        )}
      />
    </>
  )
}
