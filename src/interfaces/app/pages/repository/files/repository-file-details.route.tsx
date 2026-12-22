import { RepositoryNavLink } from '../../../layouts/repository/repository-navigation-entry.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { ArrowLeftIcon } from 'lucide-react'
import { buttonVariants } from '@/interfaces/shadcn/components/ui/button'
import { createFileRoute, notFound, useLocation } from '@tanstack/react-router'
import { RepositoryFiles } from '../../../features/resource/file/resource-file.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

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
  const revisionId = useLocation({
    select: (location) => location.maskedLocation?.hash ?? location.hash,
  })
  const { subject, repositoryId: scopeRepositoryId, canWrite } = useRepositoryPageContext()
  return (
    <>
      <RepositoryNavLink
        to="/repositories/$ownerId/$repositoryId/content/files"
        params={{ ownerId, repositoryId }}
        className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'w-fit' })}
      >
        <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
        {m.back_file_list()}
      </RepositoryNavLink>
      <RepositoryFiles
        scope={{ subject, repositoryId: scopeRepositoryId }}
        canWrite={canWrite}
        fileId={fileId}
        renderRevisionLink={(id) => (
          <RepositoryNavLink
            to="/repositories/$ownerId/$repositoryId/content/files/$fileId"
            params={{ ownerId, repositoryId, fileId }}
            hash={id}
            className="text-sm underline"
          >
            {m.repository_revision_link()}
          </RepositoryNavLink>
        )}
        revisionId={revisionId}
      />
    </>
  )
}
