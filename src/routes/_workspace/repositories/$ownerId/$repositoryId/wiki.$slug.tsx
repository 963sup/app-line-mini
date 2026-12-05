import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { RepositoryWiki } from '../../../../../contexts/repository/ui'
import { useRepositoryPage } from './-repository-context'
export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/wiki/$slug')({
  validateSearch: (search: Record<string, unknown>) => {
    const v = search.version
    if (v === undefined) return { version: undefined }
    if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 1) throw notFound()
    return { version: v }
  },
  component: Page,
})
function Page() {
  const { subject, ownerId, repositoryId, canManage, archived } = useRepositoryPage()
  const { slug } = Route.useParams()
  const { version } = Route.useSearch()
  return (
    <>
      <Link to="/repositories/$ownerId/$repositoryId/wiki" params={{ ownerId, repositoryId }}>
        Wiki 清單
      </Link>
      <RepositoryWiki
        scope={{ subject, repositoryId }}
        slug={slug}
        version={version}
        canWrite={canManage && !archived}
        renderPage={(slug, label, version) => (
          <Link
            to="/repositories/$ownerId/$repositoryId/wiki/$slug"
            params={{ ownerId, repositoryId, slug }}
            search={{ version }}
          >
            {label}
          </Link>
        )}
      />
    </>
  )
}
