import { RepositoryProjectViews } from '../../features/project'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryViewsPage({
  renderLink,
}: {
  renderLink: import('react').ComponentProps<typeof RepositoryProjectViews>['renderLink']
}) {
  const { ownerId, subject, repositoryId } = useRepositoryPageContext()
  return (
    <RepositoryProjectViews
      ownerId={ownerId}
      subject={subject}
      repositoryId={repositoryId}
      renderLink={renderLink}
    />
  )
}
