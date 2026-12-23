import { RepositoryNavLink } from './repository-navigation-entry.view'
import * as navMsg from '@/interfaces/app/i18n/generated/messages.js'
import { issueViews } from '../../../../contexts/collaboration/contracts/repository-client.api'
import { issueLabels } from './repository-issue-labels.model'
import { Outlet, createFileRoute, useLocation } from '@tanstack/react-router'
import { RepositorySectionLayout } from './repository-section.layout'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/issues')({
  component: RoutePage,
})

function RoutePage() {
  const params = Route.useParams()
  const { pathname, search } = useLocation()
  const currentView = issueViews.find((id) => id === search.view) ?? 'all'
  const list = pathname.replace(/\/$/, '').endsWith('/issues')
  if (!list) return <Outlet />
  return (
    <RepositorySectionLayout
      navigation={
        <nav aria-label={navMsg.issue_views_nav()} className="page-subnav">
          {issueViews.map((id) => (
            <RepositoryNavLink
              key={id}
              to="/repositories/$ownerId/$repositoryId/issues"
              params={params}
              search={(previous) => ({
                ...previous,
                view: id === 'all' ? undefined : id,
                state: undefined,
                q: undefined,
              })}
              activeOptions={{ exact: true, explicitUndefined: true }}
              aria-current={id === currentView ? 'page' : undefined}
            >
              {issueLabels[id]()}
            </RepositoryNavLink>
          ))}
        </nav>
      }
    >
      <Outlet />
    </RepositorySectionLayout>
  )
}
