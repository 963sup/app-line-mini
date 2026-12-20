import type { ComponentProps } from 'react'
import { RepositoryActions } from '../../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

export function RepositoryActionsPage({
  workflow,
  renderRun,
}: Pick<ComponentProps<typeof RepositoryActions>, 'workflow' | 'renderRun'>) {
  const { subject, ownerId, repositoryId } = useRepositoryPageContext()
  return (
    <RepositoryActions
      subject={subject}
      ownerId={ownerId}
      repositoryId={repositoryId}
      workflow={workflow}
      renderRun={renderRun}
    />
  )
}
