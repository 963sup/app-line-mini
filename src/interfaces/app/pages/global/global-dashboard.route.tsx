import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { lazy } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'

const DashboardPage = lazy(async () => ({
  default: (await import('./global-dashboard.page')).DashboardPage,
}))

export const Route = createFileRoute('/_mini-app/dashboard')({ component: RoutePage })

function RoutePage() {
  const { workspace, team } = Route.useSearch()
  const session = useMiniAppContext()
  if (!session) return null

  return (
    <DashboardPage
      issuesLink={
        <Link
          to="/browse/$section"
          params={{ section: 'issues' }}
          search={{ workspace, team, assigned: true, state: 'open' }}
        >
          {m.view_all()}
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
