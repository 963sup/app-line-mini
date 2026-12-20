import type { ComponentProps } from 'react'
import { RepositoryProjectLinks } from '../../features/project/project-public.entry'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context.model'

export function RepositoryProjectsPage({
  renderLink,
}: {
  renderLink: ComponentProps<typeof RepositoryProjectLinks>['renderLink']
}) {
  const { ownerId, subject, repositoryId, canWrite } = useRepositoryPageContext()
  return (
    <RepositoryProjectLinks
      key={repositoryId}
      ownerId={ownerId}
      subject={subject}
      repositoryId={repositoryId}
      canEdit={canWrite}
      renderLink={renderLink}
    />
  )
}
