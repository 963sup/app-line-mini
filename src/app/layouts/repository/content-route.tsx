import { RepositoryNavLink as Link } from './repository-navigation-entry'
import * as navMsg from '@/app/i18n/generated/messages.js'
import { createFileRoute, Outlet, useRouterState } from '@tanstack/react-router'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/content')({
  component: ContentRoute,
})

function ContentRoute() {
  const branch = useRouterState({
    select: ({ location }) =>
      typeof location.search.branch === 'string' ? location.search.branch : undefined,
  })
  const params = Route.useParams()
  return (
    <>
      <nav aria-label={navMsg.repository_content_nav()} className="page-subnav">
        <Link
          to="/repositories/$ownerId/$repositoryId/content/files"
          params={params}
          search={{ branch }}
          activeOptions={{ includeSearch: false }}
        >
          {navMsg.files_nav()}
        </Link>
        <Link
          to="/repositories/$ownerId/$repositoryId/content/documents"
          params={params}
          search={{ branch }}
          activeOptions={{ includeSearch: false }}
        >
          {navMsg.workspace_title()}
        </Link>
      </nav>
      <Outlet />
    </>
  )
}
