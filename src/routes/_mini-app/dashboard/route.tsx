import { lazy } from 'react'
import { renderResourceLink } from '../-resource-link'
import { createFileRoute, Link } from '@tanstack/react-router'

const DashboardPage = lazy(async () => ({
  default: (await import('../../../app/pages/workspace/dashboard-page')).DashboardPage,
}))

export const Route = createFileRoute('/_mini-app/dashboard')({ component: RoutePage })

function RoutePage() {
  const { workspace, team } = Route.useSearch()
  return (
    <DashboardPage
      renderHit={(hit) => renderResourceLink(hit, { workspace, team })}
      issuesLink={
        <Link to="/browse/$section" params={{ section: 'issues' }} search={{ workspace, team }}>
          查看所有 Issue
        </Link>
      }
      inboxLink={
        <Link to="/notifications" search={{ workspace, team, unread: true }}>
          查看未讀通知
        </Link>
      }
    />
  )
}
