import type { ComponentProps, ReactNode } from 'react'
import { RepositoryWiki } from '../../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

export function RepositoryWikiPage({
  renderPage,
  ...article
}: Pick<ComponentProps<typeof RepositoryWiki>, 'renderPage'> &
  ({ slug: string; version?: number; backLink: ReactNode } | { slug?: never })) {
  const { subject, repositoryId, canWrite } = useRepositoryPageContext()
  const wiki = (
    <RepositoryWiki
      scope={{ subject, repositoryId }}
      canWrite={canWrite}
      renderPage={renderPage}
      {...(article.slug === undefined ? {} : { slug: article.slug, version: article.version })}
    />
  )
  return article.slug === undefined ? (
    wiki
  ) : (
    <>
      {article.backLink}
      {wiki}
    </>
  )
}
