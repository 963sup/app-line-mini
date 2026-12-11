import { RepositoryProjectLinks } from '../../features/project'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryProjectsPage({
  renderLink,
}: {
  renderLink: import('react').ComponentProps<typeof RepositoryProjectLinks>['renderLink']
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
