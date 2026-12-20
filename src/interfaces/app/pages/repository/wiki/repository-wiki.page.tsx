import type { ComponentProps } from 'react'
import { RepositoryWiki } from '../../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

export function WikiIndexPage({
  renderPage,
}: {
  renderPage: ComponentProps<typeof RepositoryWiki>['renderPage']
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
