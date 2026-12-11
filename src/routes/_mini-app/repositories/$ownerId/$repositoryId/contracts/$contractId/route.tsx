import { ArrowLeftIcon } from 'lucide-react'
import { buttonVariants } from '@/shadcn/components/ui/button'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { ContractDetailPage } from '../../../../../../../app/pages/repository/contract-details-page'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/contracts/$contractId',
)({
  beforeLoad: ({ params }) => {
    if (!/^[a-f0-9]{64}$/.test(params.contractId)) throw notFound()
  },
  component: RoutePage,
})

function RoutePage() {
  const { ownerId, repositoryId } = Route.useParams()
  return (
    <ContractDetailPage
      renderIssue={(number, title) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
          params={{ ownerId, repositoryId, issueNumber: String(number) }}
        >
          #{number} {title}
        </Link>
      )}
      renderEvidence={({ fileId, revisionId }) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/content/files/$fileId"
          params={{ ownerId, repositoryId, fileId }}
          hash={revisionId}
        >
          查看檔案版本 {revisionId.slice(0, 8)}
        </Link>
      )}
      backLink={
        <Link
          to="/repositories/$ownerId/$repositoryId/contracts"
          params={{ ownerId, repositoryId }}
          className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'w-fit' })}
        >
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          返回合約清單
        </Link>
      }
      contractId={Route.useParams().contractId}
    />
  )
}
