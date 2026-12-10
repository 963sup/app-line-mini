import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { WorkspaceHomePage } from '../../app/pages/workspace/home-page'

export const Route = createFileRoute('/_mini-app/')({
  beforeLoad: ({ location }) => {
    const params = new URLSearchParams(location.searchStr)
    const view = params.get('view')
    if (view === 'dashboard' || view === 'notifications' || view === 'profile') {
      params.delete('view')
      throw redirect({
        href:
          '/' +
          view +
          (params.size ? '?' + params : '') +
          (location.hash ? '#' + location.hash : ''),
        replace: true,
      })
    }
  },
  component: RoutePage,
})

function RoutePage() {
  return (
    <WorkspaceHomePage
      navigation={
        <nav aria-label="首頁導覽" className="page-subnav">
          <Link to="/" activeOptions={{ exact: true, includeSearch: false }}>
            首頁總覽
          </Link>
          <Link to="/search">搜尋資源</Link>
          <Link to="/notifications">通知收件匣</Link>
        </nav>
      }
      dashboardLink={
        <Link to="/dashboard" className="underline">
          查看儀表板
        </Link>
      }
    />
  )
}
