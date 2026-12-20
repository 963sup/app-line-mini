import type { ComponentProps, ReactNode } from 'react'
import { RepositoryWiki } from '../../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

export function WikiArticlePage({
  slug,
  version,
  renderPage,
  backLink,
}: { slug: string; version?: number } & {
  renderPage: ComponentProps<typeof RepositoryWiki>['renderPage']
  backLink: ReactNode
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
