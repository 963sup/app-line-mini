import type { ComponentProps, ReactNode } from 'react'
import { RepositoryActions } from '../../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

export function RepositoryActionsPage(
  props:
    | Pick<ComponentProps<typeof RepositoryActions>, 'workflow' | 'renderRun'>
    | { runId: string; backLink: ReactNode },
) {
  const { subject, ownerId, repositoryId } = useRepositoryPageContext()
  const actions = (
    <RepositoryActions
      subject={subject}
      ownerId={ownerId}
      repositoryId={repositoryId}
      {...('runId' in props ? { runId: props.runId } : props)}
    />
  )
  return 'runId' in props ? (
    <>
      {props.backLink}
      {actions}
    </>
  ) : (
    actions
  )
}
