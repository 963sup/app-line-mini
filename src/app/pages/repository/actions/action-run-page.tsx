import type { ReactNode } from 'react'
import { RepositoryActions } from '../../../features/repository'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context'

export function ActionRunDetailPage({ runId, backLink }: { runId: string; backLink: ReactNode }) {
  const { subject, ownerId, repositoryId } = useRepositoryPageContext()
  return (
    <>
      {backLink}
      <RepositoryActions
        subject={subject}
        ownerId={ownerId}
        repositoryId={repositoryId}
        runId={runId}
      />
    </>
  )
}
