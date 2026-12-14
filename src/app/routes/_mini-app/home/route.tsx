import { lazy } from 'react'
import { createFileRoute } from '@tanstack/react-router'

const HomeContent = lazy(() => import('./-content'))

export const Route = createFileRoute('/_mini-app/home')({ component: RoutePage })

function RoutePage() {
  const { workspace, team } = Route.useSearch()
  return <HomeContent workspace={workspace} team={team} />
}
