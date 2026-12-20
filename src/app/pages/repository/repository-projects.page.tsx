import type { ComponentProps } from 'react'
import { RepositoryProjectLinks } from '../../features/project/project-public.entry'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context.model'

export function RepositoryProjectsPage({
  renderLink,
}: {
  renderLink: ComponentProps<typeof RepositoryProjectLinks>['renderLink']
}) {
  const { ownerId, subject, repositoryId, canManage, archived } = useRepositoryPageContext()
  return (
    <RepositoryProjectLinks
      key={repositoryId}
      ownerId={ownerId}
      subject={subject}
      repositoryId={repositoryId}
      canEdit={canManage && !archived}
      renderLink={renderLink}
    />
  )
}
