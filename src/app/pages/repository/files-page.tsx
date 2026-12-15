import { RepositoryFileWorkspace } from '../../features/content/file'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryFilesPage({
  target,
  renderFile,
}: {
  target: import('react').ComponentProps<typeof RepositoryFileWorkspace>['target']
  renderFile: import('react').ComponentProps<typeof RepositoryFileWorkspace>['renderFile']
}) {
  const { subject, ownerId, repositoryId, canManage, archived } = useRepositoryPageContext()
  return (
    <RepositoryFileWorkspace
      key={JSON.stringify([subject, repositoryId])}
      target={target}
      ownerId={ownerId}
      scope={{ subject, repositoryId }}
      canWrite={canManage && !archived}
      renderFile={renderFile}
    />
  )
}
