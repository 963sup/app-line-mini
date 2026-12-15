import { RepositoryWiki } from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function WikiIndexPage({
  renderPage,
}: {
  renderPage: import('react').ComponentProps<typeof RepositoryWiki>['renderPage']
}) {
  const { subject, repositoryId, canManage, archived } = useRepositoryPageContext()
  return (
    <RepositoryWiki
      scope={{ subject, repositoryId }}
      canWrite={canManage && !archived}
      renderPage={renderPage}
    />
  )
}
