import * as navMsg from '@/app/i18n/generated/messages.js'
import { issueViews } from './-issue-views'
import { issueLabels } from './-issue-labels'
import { createFileRoute, Link, Outlet, useLocation } from '@tanstack/react-router'
import { RepositorySectionLayout } from '../../../../../../app/layouts/repository/section-layout'

export type IssueView = (typeof issueViews)[number]

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/issues')({
  component: RoutePage,
})
export { issueViews }

function RoutePage() {
  const params = Route.useParams()
  const { pathname, search } = useLocation()
  const currentView = issueViews.find((id) => id === search.view) ?? 'all'
  const list = pathname.replace(/\/$/, '').endsWith('/issues')
  return (
    <RepositorySectionLayout
      navigation={
        <nav aria-label={navMsg.issue_views_nav()} className="page-subnav">
          {issueViews.map((id) => (
            <Link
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
              aria-current={list && id === currentView ? 'page' : undefined}
            >
              {issueLabels[id]()}
            </Link>
          ))}
        </nav>
      }
    >
      <Outlet />
    </RepositorySectionLayout>
  )
}
