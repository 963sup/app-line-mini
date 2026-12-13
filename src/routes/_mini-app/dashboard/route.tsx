import * as m from '@/app/i18n/generated/messages.js'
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
          {m.view_all_issues()}
        </Link>
      }
      inboxLink={
        <Link to="/notifications" search={{ workspace, team, unread: true }}>
          {m.view_unread_notifications()}
        </Link>
      }
    />
  )
}
