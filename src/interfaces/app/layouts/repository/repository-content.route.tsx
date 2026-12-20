import { RepositoryNavLink } from './repository-navigation-entry.view'
import * as navMsg from '@/interfaces/app/i18n/generated/messages.js'
import { Outlet, createFileRoute, useRouterState } from '@tanstack/react-router'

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
        <RepositoryNavLink
          to="/repositories/$ownerId/$repositoryId/content/files"
          params={params}
          search={{ branch }}
          activeOptions={{ includeSearch: false }}
        >
          {navMsg.files_nav()}
        </RepositoryNavLink>
        <RepositoryNavLink
          to="/repositories/$ownerId/$repositoryId/content/documents"
          params={params}
          search={{ branch }}
          activeOptions={{ includeSearch: false }}
        >
          {navMsg.workspace_title()}
        </RepositoryNavLink>
      </nav>
      <Outlet />
    </>
  )
}
