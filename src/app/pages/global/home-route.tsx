import { lazy } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context'

const HomeContent = lazy(() => import('./home-content'))

export const Route = createFileRoute('/_mini-app/home')({ component: RoutePage })

function RoutePage() {
  const { workspace, team } = Route.useSearch()
  const session = useMiniAppContext()
  if (!session) return null

  return <HomeContent workspace={workspace} team={team} />
}
