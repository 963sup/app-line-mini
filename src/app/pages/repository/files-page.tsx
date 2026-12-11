import { RepositoryFiles } from '../../features/content/file'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryFilesPage({
  renderFile,
}: {
  renderFile: import('react').ComponentProps<typeof RepositoryFiles>['renderFile']
}) {
  const { subject, repositoryId, canManage, archived } = useRepositoryPageContext()
  return (
    <RepositoryFiles
      scope={{ subject, repositoryId }}
      canWrite={canManage && !archived}
      renderFile={renderFile}
    />
  )
}
