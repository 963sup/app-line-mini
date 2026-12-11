import { RepositoryFiles } from '../../features/content/file'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function FileDetailPage({
  fileId,
  revisionId,
  backLink,
}: { fileId: string; revisionId: string } & { backLink: import('react').ReactNode }) {
  const { subject, repositoryId, archived, canManage } = useRepositoryPageContext()
  return (
    <>
      {backLink}
      <RepositoryFiles
        scope={{ subject, repositoryId }}
        fileId={fileId}
        revisionId={revisionId}
        canWrite={canManage && !archived}
      />
    </>
  )
}
