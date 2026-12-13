import * as m from '@/app/i18n/generated/messages.js'
import { ArrowLeftIcon } from 'lucide-react'
import { buttonVariants } from '@/shadcn/components/ui/button'
import { createFileRoute, Link, useLocation, notFound } from '@tanstack/react-router'
import { FileDetailPage } from '../../../../../../../../app/pages/repository/file-details-page'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/content/files/$fileId',
)({
  beforeLoad: ({ params }) => {
    if (!/^[a-f0-9]{64}$/.test(params.fileId)) throw notFound()
  },
  component: RoutePage,
})

function RoutePage() {
  const { ownerId, repositoryId } = Route.useParams()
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
      fileId={Route.useParams().fileId}
      revisionId={useLocation({ select: (location) => location.hash })}
    />
  )
}
