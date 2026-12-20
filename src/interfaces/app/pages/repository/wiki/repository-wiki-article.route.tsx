import { RepositoryNavLink } from '../../../layouts/repository/repository-navigation-entry.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { WikiArticlePage } from './repository-wiki-article.page'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/wiki/$slug')({
  validateSearch: (search: Record<string, unknown>): { version?: number } => {
    const v = search.version
    if (v === undefined) return { version: undefined }
    if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 1) throw notFound()
    return { version: v }
  },
  component: RoutePage,
})

function RoutePage() {
  const { ownerId, repositoryId } = Route.useParams()
  return (
    <WikiArticlePage
      renderPage={(slug, label, version) => (
        <RepositoryNavLink
          to="/repositories/$ownerId/$repositoryId/wiki/$slug"
          params={{ ownerId, repositoryId, slug }}
          search={{ version }}
        >
          {label}
        </RepositoryNavLink>
      )}
      backLink={
        <RepositoryNavLink
          to="/repositories/$ownerId/$repositoryId/wiki"
          params={{ ownerId, repositoryId }}
        >
          {m.wiki_list()}
        </RepositoryNavLink>
      }
      slug={Route.useParams().slug}
      version={Route.useSearch().version}
    />
  )
}
