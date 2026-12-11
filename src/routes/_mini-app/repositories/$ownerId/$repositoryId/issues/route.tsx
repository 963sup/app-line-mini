import { issueViews } from './-issue-views'
import { createFileRoute, Link, Outlet, useLocation } from '@tanstack/react-router'
import { IssueLayout } from '../../../../../../app/layouts/repository/issues-layout'

export type IssueView = (typeof issueViews)[number]['id']

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/issues')({
  component: RoutePage,
})
export { issueViews }

function RoutePage() {
  const params = Route.useParams()
  const { pathname, search } = useLocation()
  const currentView = issueViews.find(({ id }) => id === search.view)?.id ?? 'all'
  const list = pathname.replace(/\/$/, '').endsWith('/issues')
  return (
    <IssueLayout
      navigation={
        <nav aria-label="Issue views" className="page-subnav">
          {issueViews.map(({ id, label }) => (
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
              {label}
            </Link>
          ))}
        </nav>
      }
    >
      <Outlet />
    </IssueLayout>
  )
}
