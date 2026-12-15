import { RepositoryFiles } from '../../features/content/file'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function FileDetailPage({
  fileId,
  revisionId,
  backLink,
  renderRevisionLink,
}: { fileId: string; revisionId: string } & {
  renderRevisionLink: (id: string) => import('react').ReactNode
  backLink: import('react').ReactNode
}) {
  const { subject, repositoryId, archived, canManage } = useRepositoryPageContext()
  return (
    <>
      {backLink}
      <RepositoryFiles
        scope={{ subject, repositoryId }}
        fileId={fileId}
        revisionId={revisionId}
        renderRevisionLink={renderRevisionLink}
        canWrite={canManage && !archived}
      />
    </>
  )
}
