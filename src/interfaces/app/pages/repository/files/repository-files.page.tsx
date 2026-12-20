import type { ComponentProps } from 'react'
import { RepositoryFileWorkspace } from '../../../features/resource/file/resource-file.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

export function RepositoryFilesPage({
  target,
  renderFile,
}: {
  target: ComponentProps<typeof RepositoryFileWorkspace>['target']
  renderFile: ComponentProps<typeof RepositoryFileWorkspace>['renderFile']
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
