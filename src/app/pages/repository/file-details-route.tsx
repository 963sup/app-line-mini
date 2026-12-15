import { RepositoryNavLink as Link } from '../../layouts/repository/repository-navigation-entry'
import * as m from '@/app/i18n/generated/messages.js'
import { ArrowLeftIcon } from 'lucide-react'
import { buttonVariants } from '@/shadcn/components/ui/button'
import { createFileRoute, useLocation, notFound } from '@tanstack/react-router'
import { FileDetailPage } from './file-details-page'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/content/files/$fileId',
)({
  beforeLoad: ({ params }) => {
    if (!/^[a-f0-9]{64}$/.test(params.fileId)) throw notFound()
  },
  component: RoutePage,
})

function RoutePage() {
  const { ownerId, repositoryId, fileId } = Route.useParams()
  return (
    <FileDetailPage
      backLink={
        <Link
          to="/repositories/$ownerId/$repositoryId/content/files"
          params={{ ownerId, repositoryId }}
          className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'w-fit' })}
        >
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          {m.back_file_list()}
        </Link>
      }
      fileId={fileId}
      renderRevisionLink={(id) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/content/files/$fileId"
          params={{ ownerId, repositoryId, fileId }}
          hash={id}
          className="text-sm underline"
        >
          {m.repository_revision_link()}
        </Link>
      )}
      revisionId={useLocation({
        select: (location) => location.maskedLocation?.hash ?? location.hash,
      })}
    />
  )
}
