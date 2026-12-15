import { RepositoryWiki } from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function WikiArticlePage({
  slug,
  version,
  renderPage,
  backLink,
}: { slug: string; version?: number } & {
  renderPage: import('react').ComponentProps<typeof RepositoryWiki>['renderPage']
  backLink: import('react').ReactNode
}) {
  const { subject, repositoryId, canManage, archived } = useRepositoryPageContext()
  return (
    <>
      {backLink}
      <RepositoryWiki
        scope={{ subject, repositoryId }}
        slug={slug}
        version={version}
        canWrite={canManage && !archived}
        renderPage={renderPage}
      />
    </>
  )
}
