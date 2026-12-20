import type { ReactNode } from 'react'
import { RepositoryFiles } from '../../../features/resource/file/resource-file.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

export function FileDetailPage({
  fileId,
  revisionId,
  backLink,
  renderRevisionLink,
}: { fileId: string; revisionId: string } & {
  renderRevisionLink: (id: string) => ReactNode
  backLink: ReactNode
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
