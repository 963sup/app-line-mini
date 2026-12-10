import { createFileRoute, Link } from '@tanstack/react-router'
import { DashboardPage } from '../../../app/pages/workspace/dashboard-page'

export const Route = createFileRoute('/_mini-app/dashboard')({ component: RoutePage })

function RoutePage() {
  return (
    <DashboardPage
      navigation={
        <nav aria-label="儀表板導覽" className="page-subnav">
          <Link to="/dashboard" activeOptions={{ exact: true, includeSearch: false }}>
            帳戶總覽
          </Link>
          <Link to="/profile" search={{ tab: 'settings' }}>
            帳戶設定
          </Link>
        </nav>
      }
    />
  )
}
